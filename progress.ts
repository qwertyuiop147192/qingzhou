import {validate} from "./ui/schema.js";
const headers = {"Cache-Control":"no-store, private","X-Content-Type-Options":"nosniff"};
const reply = (data: unknown,status=200) => Response.json(data,{status,headers});
const maxRows=160;
type Incoming = {key:string,stamp:string,value:unknown};
type Row = {revision:number,item:string,stamp:string,payload:string};
export async function sync(request:Request,write:boolean,owner:string,db:D1Database){
 if(request.headers.get("X-Plan-Owner")!==owner)return reply({},403);
  const since=Number(new URL(request.url).searchParams.get("since") || "0");
  if (!Number.isSafeInteger(since)||since<0) return reply({error:"cursor"},400);
  const stmts:D1PreparedStatement[]=[];
  let edits:Incoming[]=[];
  if (write) {
    if (!(request.headers.get("content-type")||"").toLowerCase().startsWith("application/json")
      || request.headers.get("sec-fetch-site")==="cross-site") return reply({error:"type"},415);
    if (Number(request.headers.get("content-length"))>400000) return reply({error:"size"},413);
    const raw=await request.text();
    if(raw.length>400000) return reply({error:"size"},413);
    try { edits=JSON.parse(raw).entries; } catch {return reply({error:"parse"},400)}
    if(!Array.isArray(edits)||edits.length<1||edits.length>40) return reply({error:"batch"},400);
    // SQLite allocates a new revision on each successful insert/update.
    const put = db.prepare("INSERT INTO planner_journal(owner,item,stamp,payload) VALUES (?,?,?,?) ON CONFLICT(owner,item) DO UPDATE SET stamp=excluded.stamp, payload=excluded.payload, revision=excluded.revision WHERE excluded.stamp > planner_journal.stamp");
    for (const e of edits) {
      if (!e || typeof e.key!=="string" || !/^[a-z]{1,14}:[a-zA-Z0-9:_-]{1,95}$/.test(e.key)
        || typeof e.stamp!=="string" || !/^[0-9]{13}_[a-z0-9]{6,20}$/.test(e.stamp)
        || Number(e.stamp.slice(0,13))>Date.now()+86400000
        || e.value===undefined || !validate(e.key,e.value)) return reply({error:"item"},400);
      const payload=JSON.stringify(e.value);
      if(payload.length>2800) return reply({error:"item_size"},413);
      stmts.push(put.bind(owner,e.key,e.stamp,payload));
    }
    // Return current versions even when the same key was already superseded.
    const slots=edits.map(()=>"?").join(",");
    stmts.push(db.prepare("SELECT revision,item,stamp,payload FROM planner_journal WHERE owner=? AND item IN ("+slots+")").bind(owner,...edits.map(e=>e.key)));
  }
  stmts.push(db.prepare("SELECT revision,item,stamp,payload FROM planner_journal WHERE owner=? AND revision>? ORDER BY revision LIMIT ?").bind(owner,since,maxRows+1));
  const res=await db.batch<Row>(stmts);
  const changes=res[res.length-1].results;
  const visible=changes.slice(0,maxRows);
  const ack=write?res[res.length-2].results:[];
  return reply({cursor:visible.at(-1)?.revision??since,more:changes.length>maxRows,
    rows:[...visible,...ack].map(v=>({key:v.item,stamp:v.stamp,value:JSON.parse(v.payload)}))});
}
