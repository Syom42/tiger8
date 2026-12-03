import { useState } from "react";
import type { IsraelFood } from "../../../shared/food";
import { findIsraelFoods } from "../../../shared/israelCatalog";
import { Btn } from "./ui";

export function IsraelFoodPicker({ foods,onPick,initialText="" }: {foods:IsraelFood[];onPick:(food:IsraelFood,displayName?:string)=>void;initialText?:string}) {
  const [text,setText]=useState(initialText);
  const matches=findIsraelFoods(foods,text);
  const rice=/בסמטי|basmati/i.test(text) ? foods.find(f=>f.israelCode===2721) : undefined;
  return <section className="space-y-2"><label className="block text-sm font-medium">הוספת מזון מהמאגר הישראלי
    <input dir="auto" className="block w-full min-h-11 rounded border border-border bg-input-background px-3" placeholder="למשל: ביצה, חזה עוף או פתיתים" value={text} onChange={e=>setText(e.target.value)}/>
  </label><div className="flex flex-wrap gap-2">{matches.map(food=><Btn key={food.israelCode} variant="outline" onClick={()=>{onPick(food);setText("");}}>{food.name}</Btn>)}</div>
    {!matches.length && <p role="status" className="text-sm">לא נמצאה התאמה מדויקת במאגר הישראלי. אפשר להזין ערכים מהאריזה.</p>}
    {!matches.length && rice && !/יבש|יבשה|לא מבושל|raw|dry|uncooked/i.test(text) && <Btn variant="outline" onClick={()=>{onPick(rice,"אורז בסמטי מבושל (אומדן לפי אורז לבן)");setText("");}}>אם האורז מבושל: להשתמש באורז לבן מבושל כאומדן</Btn>}
  </section>;
}

export function IsraelQuantity({food,onPick}:{food:IsraelFood;onPick:(grams:number,hint:string)=>void}) {
  const egg=food.israelCode===1564;
  const [count,setCount]=useState("1");
  if (!food.portions.length) return <p className="text-sm">למזון הזה אין מידה ביתית מאומתת. אפשר להזין גרמים.</p>;
  return <fieldset className="space-y-2"><legend>{egg?"כמה ביצים ובאיזה גודל?":"בחירת כמות לפי מידה"}</legend>
    <label className="text-sm">{egg?"מספר ביצים":"מספר יחידות"} <input className="w-20 min-h-11 rounded border border-border bg-input-background px-2" dir="ltr" type="number" step="any" min="0.01" value={count} onChange={e=>setCount(e.target.value)}/></label>
    <div className="flex flex-wrap gap-2">{food.portions.map(p=>{
      const grams=Math.round(Number(count)*p.grams*100)/100;
      const label=egg?p.label.replace(/^יחידה\s+/,''):p.label;
      return <Btn variant="outline" key={`${p.unit}:${p.grams}`} disabled={!Number.isFinite(grams)||grams<=0||grams>5000} onClick={()=>onPick(grams,`${count} × ${label}`)}>{label} · {grams.toLocaleString("he-IL")} גרם</Btn>;
    })}</div></fieldset>;
}
