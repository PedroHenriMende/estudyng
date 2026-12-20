export function classroomSlide(room) {
    const {title,body,layout,image,sourcePage}=room.deck.sections[room.index];
    return {title:room.deck.title,index:room.index,total:room.deck.sections.length,revision:room.revision,
        slide:{title,body,layout,image,sourcePage}};
}

export function createClassroomStreams(readRoom) {
    const channels=new Map();
    let connections=0;

    function write(res,event) {
        if(!res.destroyed&&!res.writableEnded&&!res.write(event))res.destroy();
    }
    function send(room) {
        const channel=channels.get(room.code);
        if(!channel||room.revision<=channel.revision)return;
        channel.revision=room.revision;
        const event='event: slide\ndata: '+JSON.stringify(classroomSlide(room))+'\n\n';
        for(const client of channel.clients)write(client,event);
    }
    function end(code) {
        const channel=channels.get(code);
        if(channel)for(const client of channel.clients) {
            if(!client.destroyed&&!client.writableEnded)client.end('event: ended\ndata: {}\n\n');
        }
    }
    async function subscribe(room,res) {
        if(res.destroyed)return true;
        const {code}=room;
        let channel=channels.get(code);
        if(connections>=400||channel?.clients.size>=100)return false;
        if(!channel) {
            channel={clients:new Set(),revision:-1};
            const timer=setInterval(async()=>{
                for(const client of channel.clients)write(client,': heartbeat\n\n');
                try {
                    const latest=await readRoom(code);
                    if(latest)send(latest);
                    else end(code);
                } catch(error) {
                    console.error('Atualização da sala:',error.code??error.name);
                }
            },20_000).unref();
            channel.timer=timer;
            channels.set(code,channel);
        }
        channel.clients.add(res);
        connections++;
        res.once('close',()=>{
            if(channel.clients.delete(res))connections--;
            if(!channel.clients.size) {
                clearInterval(channel.timer);
                channels.delete(code);
            }
        });
        res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store, no-transform',
            'X-Accel-Buffering':'no','X-Content-Type-Options':'nosniff'});
        write(res,'retry: 2000\n\nevent: slide\ndata: '+JSON.stringify(classroomSlide(room))+'\n\n');
        try {
            // Close the gap between the initial read and registering this connection.
            const latest=await readRoom(code);
            if(!latest)end(code);
            else if(latest.revision>room.revision&&latest.revision<=channel.revision)
                write(res,'event: slide\ndata: '+JSON.stringify(classroomSlide(latest))+'\n\n');
            else if(latest.revision>room.revision)send(latest);
        } catch {
            res.destroy();
        }
        return true;
    }
    return {subscribe,send,end};
}
