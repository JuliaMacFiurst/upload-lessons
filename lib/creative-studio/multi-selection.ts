export function selectTreeRows(visible:string[],current:string[],id:string,anchor:string|null,shift:boolean,toggle:boolean){
 const a=anchor?visible.indexOf(anchor):-1,b=visible.indexOf(id);
 if(shift&&a>=0&&b>=0){const range=visible.slice(Math.min(a,b),Math.max(a,b)+1);return toggle?[...new Set([...current,...range])]:range}
 return toggle?(current.includes(id)?current.filter(value=>value!==id):[...current,id]):[id];
}
