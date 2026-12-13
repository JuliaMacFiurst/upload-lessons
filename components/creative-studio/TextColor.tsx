import {useEffect,useState} from 'react';
import styles from '../../pages/admin/creative-studio/studio.module.css';
export function TextColor({value,recent,label,onChange}:{value:string;recent:string[];label:string;onChange:(color:string)=>void}){
 const [draft,setDraft]=useState(value);useEffect(()=>setDraft(value),[value]);
 return <fieldset className={styles.colorEditor}><legend>{label}</legend><div><input type="color" aria-label={label} value={value} onChange={e=>onChange(e.target.value)}/><input aria-label="HEX" value={draft} maxLength={7} spellCheck={false} onChange={e=>{setDraft(e.target.value);if(/^#[0-9a-f]{6}$/i.test(e.target.value))onChange(e.target.value)}} onBlur={()=>setDraft(value)}/></div><div>{recent.map(c=><button key={c} type="button" aria-label={`${label} ${c}`} title={c} style={{background:c}} onClick={()=>onChange(c)}/>)}</div></fieldset>
}
