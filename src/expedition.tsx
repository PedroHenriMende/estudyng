import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, Gem, Heart, KeyRound, Lock, Map, RadioTower, RotateCcw, Skull } from 'lucide-react';
import { useStored } from './state';

const sectors=[
  {name:'Observatório submerso',map:['###########','#S...#...G#','#.##.#.#..#','#..1...#.##','##.###...E#','#....#2...#','#.##.#.##.#','#..G......#','###########'],
    clues:[['Um mapa reduz 300 m para 3 cm. Qual distância vale 7 cm?', ['70 m','700 m','2.100 m'],1],['Qual medida indica a distância de um ponto ao Equador?', ['Longitude','Altitude','Latitude'],2]]},
  {name:'Estufa sem luz',map:['###########','#S...#..1.#','#.##...##.#','#G.#.###..#','##.#....E.#','#..2.###..#','#.#......G#','#...#.....#','###########'],
    clues:[['Na fotossíntese, qual gás é incorporado para produzir açúcares?', ['Nitrogênio','Dióxido de carbono','Oxigênio'],1],['Qual organela concentra a clorofila?', ['Cloroplasto','Mitocôndria','Núcleo'],0]]},
  {name:'Arquivo das correntes',map:['###########','#S..#....G#','#.#...##..#','#.###1..#.#','#....#..#E#','#G##.#..#.#','#..2....#.#','#.###.....#','###########'],
    clues:[['Um objeto flutua em equilíbrio. O empuxo é igual a quê?', ['Ao peso do objeto','À sua massa','À velocidade da água'],0],['Qual variável mede força por unidade de área?', ['Densidade','Pressão','Potência'],1]]}
] as const;

type Run={sector:number;position:number;energy:number;steps:number;gems:number[];keys:number[];visited:number[];won?:boolean};
const width=11;
const cells=(sector:number)=>sectors[sector].map.join('');
const distance=(a:number,b:number)=>Math.abs(a%width-b%width)+Math.abs(Math.floor(a/width)-Math.floor(b/width));
const newSector=(sector=0,energy=4,steps=0):Run=>{
  const position=cells(sector).indexOf('S');
  return {sector,position,energy,steps,gems:[],keys:[],visited:[position]};
};

export function Expedition() {
  const [run,setRun]=useStored<Run>('expedition.v1',newSector());
  const [challenge,setChallenge]=useState<number>();
  const [message,setMessage]=useState('');
  const sector=sectors[run.sector];
  const grid=cells(run.sector);
  const complete=run.keys.length===2&&run.gems.length===2;
  const dead=run.energy<=0;
  const patrol=[25,26,27,26];
  const danger=patrol[run.steps%patrol.length];

  function move(dx:number,dy:number) {
    if(dead||run.won||challenge!==undefined)return;
    const x=run.position%width+dx,y=Math.floor(run.position/width)+dy;
    if(x<0||x>=width||y<0||y>=9)return;
    const position=y*width+x;
    const tile=grid[position];
    if(tile==='#')return;
    if(tile==='E') {
      if(!complete){setMessage('Encontre os dois cristais e decifre os dois terminais para abrir a saída.');return;}
      if(run.sector===sectors.length-1)setRun({...run,won:true});
      else {setRun(newSector(run.sector+1,Math.min(run.energy+1,4),run.steps));setMessage('Setor desbloqueado. Você recuperou um ponto de energia.');}
      return;
    }
    const caught=position===patrol[(run.steps+1)%patrol.length]&&tile==='.';
    const gem=tile==='G'&&!run.gems.includes(position);
    if((tile==='1'||tile==='2')&&!run.keys.includes(position))setChallenge(position);
    setRun({...run,position,steps:run.steps+1,energy:run.energy-(caught?1:0),gems:gem?[...run.gems,position]:run.gems,
      visited:run.visited.includes(position)?run.visited:[...run.visited,position]});
    setMessage(caught?'Um drone alcançou você. Você perdeu um ponto de energia.':gem?'Cristal recuperado.':'');
  }

  const clue=challenge===undefined?undefined:sector.clues[Number(grid[challenge])-1];
  function answer(index:number) {
    if(!clue||challenge===undefined)return;
    if(index===clue[2]) {setRun({...run,keys:[...run.keys,challenge]});setMessage('Terminal decifrado.');}
    else {setRun({...run,energy:Math.max(0,run.energy-1)});setMessage('O terminal ainda está bloqueado. Você perdeu um ponto de energia.');}
    setChallenge(undefined);
  }

  return <div className="expedition">
    <header><span className="space-mark"><Compass/></span><div><h2>Expedição do Conhecimento</h2><p>Setor {run.sector+1} de {sectors.length} · {sector.name}</p></div></header>
    <p>Explore os corredores, recupere cristais, decifre terminais e evite o drone. As salas aparecem conforme você avança.</p>
    <div className="expedition-score"><span><Heart size={17}/> Energia {run.energy}/4</span><span><Gem size={17}/> Cristais {run.gems.length}/2</span><span><KeyRound size={17}/> Terminais {run.keys.length}/2</span></div>
    <div className="expedition-board" role="group" aria-label="Mapa da expedição. Use as setas do teclado." tabIndex={0} onKeyDown={event=>{
      const directions:Record<string,[number,number]>={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]};
      const dir=directions[event.key];if(dir){event.preventDefault();move(...dir);}
    }}>{[...grid].map((tile,index)=>{
      const nearby=distance(index,run.position)<=2;
      const seen=nearby||run.visited.some(spot=>distance(index,spot)<=2);
      const Symbol=index===run.position?Compass:index===danger&&tile==='.'&&nearby?Skull:tile==='G'&&!run.gems.includes(index)?Gem:tile==='E'?complete?Map:Lock:
        (tile==='1'||tile==='2')&&!run.keys.includes(index)?RadioTower:undefined;
      return <span key={index} aria-hidden="true" data-tile={!seen?'fog':tile==='#'?'wall':nearby?'lit':'trail'}>{seen&&Symbol&&<Symbol/>}</span>;
    })}</div>
    <div className="expedition-controls" aria-label="Movimento">{([[0,-1,ArrowUp,'Cima'],[-1,0,ArrowLeft,'Esquerda'],[0,1,ArrowDown,'Baixo'],[1,0,ArrowRight,'Direita']] as const).map(([x,y,Icon,label])=>
      <button key={label} className="btn" type="button" aria-label={label} disabled={dead||Boolean(run.won)||Boolean(clue)} onClick={()=>move(x,y)}><Icon size={20}/></button>)}</div>
    {clue&&<fieldset className="study-question"><legend>{clue[0]}</legend>{clue[1].map((option,index)=><button type="button" key={option} onClick={()=>answer(index)}>{option}</button>)}</fieldset>}
    <p role="status">{run.won?`Expedição concluída em ${run.steps} movimentos!`:dead?'Sua energia acabou. Reinicie a expedição para tentar outra rota.':message||`Movimentos: ${run.steps}`}</p>
    <button className="btn" onClick={()=>{setRun(newSector());setChallenge(undefined);setMessage('');}}><RotateCcw size={16}/> Reiniciar</button>
  </div>;
}
