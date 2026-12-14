const path = require('node:path');
const { createStore } = require('./store');
const STATUSES = ['available','busy','away'];
const SEED = require('./data/members.seed.json').map(({minutesAgo,...m})=>({...m,updatedAt:new Date(Date.now()-minutesAgo*60000).toISOString()}));
const TEAMS = [...new Set(SEED.map(m=>m.team))];
function createApi(file = process.env.DB_PATH || path.join(__dirname,'data','members.sqlite')) {
  const members = createStore(file,SEED);
  const clients = new Set();
  function broadcast(event,data) {
    const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for(const res of clients) {
      if(res.destroyed || res.writableEnded) clients.delete(res);
      else if(res.writableLength > 65536) { clients.delete(res); res.destroy(); }
      else res.write(message);
    }
  }
  const heartbeat = setInterval(()=>{for(const res of clients) { if(res.destroyed || res.writableEnded) clients.delete(res); else res.write(': still here\n\n'); }},25000);
  heartbeat.unref();
  return {
    // TODO 1: validate both filters, then return alphabetically sorted matches.
    list(query) {
      const {status,team}=query;
      if(status!==undefined && !STATUSES.includes(status)) return {code:400,body:{error:`Status must be one of: ${STATUSES.join(', ')}`}};
      if(team!==undefined && !TEAMS.includes(team)) return {code:400,body:{error:`Team must be one of: ${TEAMS.join(', ')}`}};
      return {code:200,body:members.all().filter(m=>(status===undefined||m.status===status)&&(team===undefined||m.team===team)).sort((a,b)=>a.name.localeCompare(b.name))};
    },
    // TODO 2: validate and commit before broadcasting the change.
    change(id,body) {
      const {status,note:rawNote=''} = body || {};
      if(!STATUSES.includes(status)) return {code:400,body:{error:`Status must be one of: ${STATUSES.join(', ')}`}};
      if(typeof rawNote!=='string') return {code:400,body:{error:'Note must be text.'}};
      const note=rawNote.replace(/\s+/g,' ').trim();
      if(note.length>80) return {code:400,body:{error:'Note must be at most 80 characters.'}};
      const member=members.update(id,status,note);
      if(!member) return {code:404,body:{error:'Member not found.'}};
      broadcast('status',member); return {code:200,body:member};
    },
    // TODO 3: compute global and team counts from persisted records.
    summary() {
      const list=members.all();
      return {code:200,body:{total:list.length,...Object.fromEntries(STATUSES.map(s=>[s,list.filter(m=>m.status===s).length])),teams:TEAMS.map(team=>({team,available:list.filter(m=>m.team===team&&m.status==='available').length,total:list.filter(m=>m.team===team).length}))}};
    },
    // TODO 4: open SSE stream and remove closed connections.
    events(res) {
      res.statusCode=200;
      res.setHeader('Content-Type','text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control','no-cache, no-transform');
      res.setHeader('X-Accel-Buffering','no');
      res.flushHeaders(); res.write('retry: 3000\n\n'); clients.add(res);
      res.on('close',()=>clients.delete(res));
    },
    close(){clearInterval(heartbeat);for(const res of clients)res.end();clients.clear();members.close();}
  };
}
module.exports={createApi};
