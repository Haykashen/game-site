import { ErrorMessage } from './Feedback';
import { Select as FormSelect } from './FormControl';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';

/** Shared localization directory control for marketplace entries and owned copies. */
export function LocalizationSelect({id,value,currentLabel,onChange,disabled=false}: {id:string;value:string;currentLabel?:string | null | undefined;onChange:(value:string)=>void;disabled?:boolean}) {
  const [items,setItems]=useState<{id:string;name:string}[]>([]);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setError('');
    void apiRequest<{items:{id:string;name:string}[]}>('/api/v1/market/localizations',{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)setItems(result.items);})
      .catch(()=>{if(!controller.signal.aborted)setError('Не удалось загрузить локализации.');});
    return ()=>controller.abort();
  },[attempt]);
  return <><FormSelect id={id} value={value} disabled={disabled} onChange={event=>onChange(event.target.value)} aria-label="Локализация">
    <option value="">Не указано</option>
    {value && !items.some(item=>item.id===value) && <option value={value}>{currentLabel || 'Текущая локализация'}</option>}
    {items.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
  </FormSelect>{error && <ErrorMessage>{error} <button type="button" className="btn-secondary" disabled={disabled} onClick={()=>setAttempt(n=>n+1)}>Повторить</button></ErrorMessage>}</>;
}
