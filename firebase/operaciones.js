function reviseOperation(data,opened,form) {
  const row=data.movimientos.find(m=>m.id===opened.id);
  if(!row||JSON.stringify(row)!==JSON.stringify(opened))throw Error("El registro cambió. Vuelva a abrirlo.");
  if(row.cargoId)throw Error("Edite el cargo completo.");
  if(!Number.isSafeInteger(form.qty)||form.qty<1)throw Error("Cantidad inválida.");
  const material=data.materiales.find(m=>m.id===row.materialId);
  if(!material)throw Error("Material inexistente.");
  const revised={...row,qty:form.qty,note:form.note.trim(),lote:(form.lote??row.lote??"").trim()||lotFor(row.mes)};
  const history=data.movimientos.filter(m=>m.materialId===material.id).map(m=>m.id===row.id?revised:m);
  const result=Ji(material.baseUnd,history);
  if(!result||!Number.isSafeInteger(result.und))throw Error("La modificación dejaría un saldo inválido.");
  return {...data,materiales:Mr(data.materiales,{...material,und:result.und}),
    movimientos:ea(data.movimientos,material.id,result.movimientos)};
}

function OperationEditor({row,save,close}) {
  const el=R.createElement;
  const [qty,setQty]=R.useState(String(row.qty)),[note,setNote]=R.useState(row.note);
  const [busy,setBusy]=R.useState(false);
  const [lot,setLot]=R.useState(row.lote||lotFor(row.mes));
  async function submit(ev){
    ev.preventDefault();
    setBusy(true);
    try{if((await save(row,{qty:Number(qty),note,lote:lot})).ok)close()}finally{setBusy(false)}
  }
  return el(Ht,{titulo:"Editar "+(row.type==="INGRESO"?"ingreso":"salida"),onClose:close},
    el("form",{onSubmit:submit},
      el("p",{className:"field-mb"},row.materialName+" · "+row.dateStr),
      el(LotFields,{month:row.mes,fixed:true,lot,setLot,hideMonth:!row.mes}),
      el("label",{className:"field-group field-mb"},"Cantidad (UND)",
        el("input",{className:"form-input",type:"number",required:true,min:1,step:1,value:qty,onChange:e=>setQty(e.target.value)})),
      el("label",{className:"field-group field-mb"},"Documento / motivo / responsable",
        el("input",{className:"form-input",value:note,onChange:e=>setNote(e.target.value)})),
      el("div",{className:"modal-footer"},
        el("button",{className:"btn btn-outline",type:"button",onClick:close},"Cancelar"),
        el("button",{className:"btn btn-dark",disabled:busy},"Guardar cambios"))));
}

function LedgerActions({row,editor,open,view}) {
  const el=R.createElement;
  const button=(label,action,warning=false)=>el("button",{type:"button",
    className:"btn btn-row "+(warning?"btn-salida":"btn-outline"),onClick:action},label);
  if(!editor)return row.cargoId?button("Ver cargo",()=>view(row.cargoId)):"—";
  return el("div",{className:"row-actions"},
    row.cargoId&&button("Ver cargo",()=>view(row.cargoId)),
    button("Editar",()=>open(row,false)),button("Anular",()=>open(row,true),true));
}
