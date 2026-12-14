const KEY='fluxoCaixa.v1';
const DEF=`Mercearia>Grãos, massas e farinhas:Açúcar branco 500|Arroz Dom Carlos 1kg 500|Feijão preto 700|Farinha Dona Benta 700|Farinha de mandioca 600|Flocão amarelo 275|Flocão de arroz 350|Massa de tapioca 600|Espaguete Galo 350
Mercearia>Café e leite:Café puro 1700|Nescau 800|Creme de leite 350
Mercearia>Temperos, molhos e óleo:ABC (óleo) 900|Alho 250|Sal Pureza 175|Sazon 500|Tempero de pacote 150|Molho de tomate Julieta 200|Maionese Hellmann's 650
Bebidas>Sem álcool:Água com/sem gás 300|Frisco (suco) 100|Pithula 500
Bebidas>Doses:Dose de bebida (R$ 2) 200|Dose de bebida (R$ 3) 300
Doces e lanches>Balas e chicletes:Bala 10|Bala de hortelã 15|Bala Icekiss 100|Pirulito 25|Trident 300
Doces e lanches>Bolachas e salgadinhos:Cream crack 550|Bolacha Show Gol 200|Salgadinho Krô 300
Açaí e sorvetes>Açaí:Açaí 200ml 1000|Copo de açaí 300ml 1500
Açaí e sorvetes>Sorvetes:Geladinho 50|Sorvete casquinha 250|Sorvete cesta 500|Sorvetes diversos 0
Padaria>:Pão 80
Limpeza>Roupa:Downy (amaciante) 750|Tixan Ypê (sabão em pó) 700|Água sanitária Ypê 400|Nutrilar (alvejante) 750
Limpeza>Casa e cozinha:Lava Bem (desinfetante) 500|Ypê (detergente) 300|Bombril 200
Higiene>:Absorvente 275|Colgate (pasta de dente) 500|Dove (desodorante) 2000|Gillette 300|Sabonete 250|Velud (papel higiênico) 700|Palito de dente 100
Cigarros e isqueiro>:Cigarro sem sabor (un.) 70|Cigarro de sabor (un.) 100|Carteira sem sabor 1000|Carteira com sabor 1200|Isqueiro 500
Outros>:Copo 400`;
function seed(){const products=[];let n=1;for(const l of DEF.split('\n')){const i=l.indexOf(':'),[cat,sub]=l.slice(0,i).split('>');for(const it of l.slice(i+1).split('|')){const m=it.match(/^(.*) (\d+)$/);products.push({id:'p'+n++,name:m[1],price:+m[2],cat,sub})}}
return {products,cart:[],day:{troco:0,sales:[],sangrias:[],received:[]},history:[],fiado:[],markup:30}}
let S,saveOk=true;
function load(){try{const r=localStorage.getItem(KEY);S=r?JSON.parse(r):seed()}catch(e){S=seed();saveOk=false}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));saveOk=true}catch(e){saveOk=false}}
load();
let tab='venda',cat='',sub='',q='',editing=false,cartOpen=true,who='';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const R=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const num=c=>(c/100).toFixed(2).replace('.',',');
const cents=v=>{v=String(v).replace(/[R$\s]/g,'');if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');return /^\d+(\.\d+)?$/.test(v)||/^\.\d+$/.test(v)?Math.round(v*100):NaN};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fdate=s=>s.split('-').reverse().join('/');
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const tot=items=>sum(items,i=>i.price*i.qty);
const owes=p=>tot(p.items)-sum(p.payments,x=>x.value);
function calc(d,mk){const vendas=sum(d.sales,s=>tot(s.items)),fiado=sum(d.received,x=>x.value),total=vendas+fiado,
sang=sum(d.sangrias,x=>x.value),gastos=sum(d.sangrias.filter(x=>x.type==='despesa'),x=>x.value),
custo=Math.round(total*100/(100+mk)),bruto=total-custo;
return {vendas,fiado,total,sang,gastos,custo,bruto,liquido:bruto-gastos,gaveta:d.troco+total-sang}}
function touch(){if(!S.day.date)S.day.date=today()}
const L=(a,b)=>`<div class="line"><span>${a}</span><span>${b}</span></div>`;
const chip=(a,v,on,label)=>`<button type="button" class="chip${on?' on':''}" data-a="${a}" data-v="${esc(v)}">${esc(label??v)}</button>`;
const cats=()=>[...new Set(S.products.map(p=>p.cat))];
const subs=c=>[...new Set(S.products.filter(p=>p.cat===c&&p.sub).map(p=>p.sub))];

/* modal */
let onOk=null;
function modal(html,ok,okLabel='Confirmar'){onOk=ok;$('#mbox').innerHTML=`<form id="mf" style="display:grid;gap:10px">${html}<div id="err" style="color:var(--bad)"></div><div class="row"><span class="sp"></span><button type="button" data-a="close">${ok?'Cancelar':'Fechar'}</button>${ok?`<button class="p">${okLabel}</button>`:''}</div></form>`;$('#modal').style.display='flex';const i=$('#mbox input:not([type=file])');if(i){i.focus();i.select()}}
function close(){$('#modal').style.display='none';onOk=null}
const fail=m=>{$('#err').textContent=m;return false};
const confirmar=(msg,fn,label)=>modal(`<div>${msg}</div>`,()=>{fn()},label);
const field=(id,label,val='',money)=>`<label>${label}<input id="${id}" value="${esc(val)}" ${money?'inputmode="decimal"':''} autocomplete="off"></label>`;

/* carrinho */
function addCart(p,price=p.price){let i=S.cart.find(x=>x.pid===p.id&&x.price===price);if(i)i.qty++;else S.cart.push({pid:p.id,name:p.name,price,qty:1})}
function pick(id){const p=S.products.find(x=>x.id===id);if(p.price>0){addCart(p);render();return}
modal(`<b>${esc(p.name)}</b>${field('v','Preço desta venda (R$)','',1)}`,()=>{const v=cents($('#v').value);if(!(v>0))return fail('Digite um valor maior que zero.');addCart(p,v)},'Adicionar')}
function renderCart(){const el=$('#cart');el.style.display=['venda','fiado'].includes(tab)||S.cart.length?'block':'none';
const scroll=$('#items')?.scrollTop||0,n=sum(S.cart,i=>i.qty);
el.innerHTML=`<div class="in"><div class="row"><button data-a="togglecart">${cartOpen?'▼':'▲'} Carrinho (${n})</button><span class="sp"></span><span class="big">${R(tot(S.cart))}</span></div>
${cartOpen?`<div id="items">${S.cart.map((i,k)=>`<div class="ci"><span>${esc(i.name)}</span><span class="mut num">${R(i.price)}</span><span class="qty"><button data-a="dec" data-v="${k}" aria-label="Menos">−</button><input data-c="cq" data-v="${k}" value="${i.qty}" inputmode="numeric" aria-label="Quantidade"><button data-a="inc" data-v="${k}" aria-label="Mais">+</button></span><span class="num">${R(i.price*i.qty)}</span><button class="d" data-a="rm" data-v="${k}" aria-label="Remover">✕</button></div>`).join('')||'<div class="mut">Clique nos produtos para adicionar.</div>'}</div>`:''}
${S.cart.length?`<div class="row" style="margin-top:6px"><button class="d" data-a="clear">Esvaziar</button><span class="sp"></span><button data-a="tofiado">Anotar no fiado</button><button class="p" data-a="sell">Fechar venda</button></div>`:''}</div>`;
if($('#items'))$('#items').scrollTop=scroll;document.body.style.paddingBottom=el.offsetHeight+16+'px'}

/* telas */
function grid(){const list=S.products.filter(p=>q?norm(p.name+' '+p.cat+' '+p.sub).includes(norm(q)):(!cat||p.cat===cat)&&(!sub||p.sub===sub));
const groups={};list.forEach(p=>(groups[p.cat+(p.sub?' › '+p.sub:'')]??=[]).push(p));
return Object.entries(groups).sort((a,b)=>cats().indexOf(a[1][0].cat)-cats().indexOf(b[1][0].cat)).map(([g,ps])=>`<h3>${esc(g)}</h3><div class="grid">${ps.map(p=>{const n=sum(S.cart.filter(i=>i.pid===p.id),i=>i.qty);
return editing?`<div class="prod edit"><span>${esc(p.name)}</span><input data-c="price" data-v="${p.id}" value="${num(p.price)}" inputmode="decimal" aria-label="Preço de ${esc(p.name)}"><button data-a="editp" data-v="${p.id}">Nome e categoria</button></div>`
:`<div class="prod${n?' in':''}"><button class="add" data-a="pick" data-v="${p.id}">${esc(p.name)}<b>${p.price?R(p.price):'digitar preço'}</b></button>${n?`<div class="qty"><button data-a="less" data-v="${p.id}" aria-label="Menos">−</button><strong>${n}</strong><button data-a="pick" data-v="${p.id}" aria-label="Mais">+</button></div>`:''}</div>`}).join('')}</div>`).join('')||'<p class="mut">Nenhum produto encontrado.</p>'}
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function vVenda(){return `<div class="row"><input id="q" placeholder="Buscar produto" value="${esc(q)}" style="max-width:320px" autocomplete="off"><span class="sp"></span><button data-a="editmode" class="${editing?'p':''}">${editing?'Concluir edição':'Editar preços'}</button><button data-a="newp">+ Novo produto</button></div>
<div class="chips">${chip('cat','',!cat,'Todos')}${cats().map(c=>chip('cat',c,cat===c)).join('')}</div>${cat&&subs(cat).length?`<div class="chips">${chip('sub','',!sub,'Tudo de '+cat)}${subs(cat).map(s=>chip('sub',s,sub===s)).join('')}</div>`:''}<div id="grid">${grid()}</div>`}
const itemsHtml=items=>items.map(i=>L(`${i.qty}× ${esc(i.name)} <span class="mut">${R(i.price)}</span>`,R(i.price*i.qty))).join('');
const saleBox=(s,n,btn)=>`<div class="box">${L(`<b>Venda ${n}</b> <span class="mut">${s.time}</span>`,`<b>${R(tot(s.items))}</b>`)}${itemsHtml(s.items)}${btn?`<div class="row" style="margin-top:8px"><button data-a="reopen" data-v="${s.id}">Voltar ao carrinho</button><button class="d" data-a="delsale" data-v="${s.id}">Cancelar venda</button></div>`:''}</div>`;
const late=()=>S.day.date&&S.day.date!==today()?`<div class="warn">O dia ${fdate(S.day.date)} ainda não foi finalizado. Finalize na aba Caixa antes de vender hoje.</div>`:'';
function vVendas(){const d=S.day,c=calc(d,S.markup);return `<h2>Vendas do dia</h2><div class="cols"><div>${d.sales.map((s,i)=>saleBox(s,i+1,true)).reverse().join('')||'<div class="box mut">Nenhuma venda ainda.</div>'}</div>
<div><div class="box">${L('Vendas',R(c.vendas))}${L('Fiado recebido',R(c.fiado))}<hr><div class="mut">Total do dia</div><div class="big">${R(c.total)}</div></div>
<div class="box"><b>Fiado recebido hoje</b>${d.received.map(x=>L(`${esc(x.name)} <span class="mut">${x.time}</span> <button class="d" data-a="delpay" data-v="${x.id}">Desfazer</button>`,R(x.value))).join('')||'<div class="mut">Nada ainda.</div>'}</div></div></div>`}
let stype='despesa';
const TYPES={despesa:'Despesa da loja',mercadoria:'Compra de mercadoria',guardado:'Retirada / guardado'};
function vSang(){const c=calc(S.day,S.markup);return `<h2>Sangrias</h2><div class="cols"><form class="box" id="sf" style="display:grid;gap:8px"><div class="chips">${Object.entries(TYPES).map(([k,v])=>chip('stype',k,stype===k,v)).join('')}</div>
<div class="mut">Todas saem do dinheiro do caixa. Só a despesa diminui o lucro, porque o custo da mercadoria já é descontado no cálculo.</div>
${field('sd','Para quê?')}${field('sv','Valor (R$)','',1)}<div id="serr" style="color:var(--bad)"></div><button class="p">Registrar sangria</button></form>
<div class="box">${L('<b>Total retirado hoje</b>',`<b>${R(c.sang)}</b>`)}${S.day.sangrias.map(x=>L(`${esc(x.desc)} <span class="mut">${TYPES[x.type]} · ${x.time}</span> <button class="d" data-a="delsang" data-v="${x.id}">Apagar</button>`,R(x.value))).join('')||'<div class="mut">Nenhuma sangria hoje.</div>'}</div></div>`}
function vCaixa(){const d=S.day,c=calc(d,S.markup),last=S.history[S.history.length-1];return `<h2>Caixa</h2>${last?`<div class="warn">No fechamento de ${fdate(last.closed)} ficaram <b>${R(last.left)}</b> no caixa.</div>`:''}<div class="cols">
<div class="box"><b>Dinheiro no caixa</b>${L('Troco do início do dia <button data-a="troco">Mudar</button>',R(d.troco))}${L('+ Vendas',R(c.vendas))}${L('+ Fiado recebido',R(c.fiado))}${L('− Sangrias',R(c.sang))}<hr><div class="mut">Deve ter na gaveta</div><div class="big">${R(c.gaveta)}</div></div>
<div class="box"><b>Lucro aproximado</b>${L('Total do dia (bruto)',R(c.total))}${L('− Custo estimado',R(c.custo))}${L(`Lucro nos produtos <button data-a="markup">${S.markup}% sobre o custo</button>`,R(c.bruto))}${L('− Despesas da loja',R(c.gastos))}<hr><div class="mut">Lucro líquido aproximado</div><div class="big">${R(c.liquido)}</div></div></div>
<button class="p" data-a="closeday">Finalizar o dia</button>`}
function vFiado(){const p=S.fiado.find(x=>x.id===who);if(p){const days=[...new Set(p.items.map(i=>i.date))].sort().reverse(),o=owes(p);
return `<div class="row"><button data-a="who" data-v="">← Todos</button><h2 style="margin:0">${esc(p.name)}</h2><span class="sp"></span><span class="big">${o?R(o):'Quitado'}</span></div>
<div class="row" style="margin:10px 0"><button data-a="addfiado">Pegar mais produtos</button><button class="p" data-a="pay" data-v="${o}" ${o>0?'':'disabled'}>Receber pagamento</button><button class="d" data-a="delperson">Apagar ficha</button></div>
<div class="cols"><div>${days.map(d=>{const it=p.items.filter(i=>i.date===d);return `<div class="box">${L(`<b>${fdate(d)}</b>`,`<b>${R(tot(it))}</b>`)}${it.map(i=>L(`${i.qty}× ${esc(i.name)} <span class="mut">${R(i.price)}</span> <button class="d" data-a="dropitem" data-v="${i.id}">Tirar 1</button>`,R(i.price*i.qty))).join('')}${o>0?`<button data-a="pay" data-v="${Math.min(o,tot(it))}">Receber valor deste dia</button>`:''}</div>`}).join('')||'<div class="box mut">Sem produtos.</div>'}</div>
<div class="box"><b>Pagamentos</b>${p.payments.map(x=>L(fdate(x.date),R(x.value))).join('')||'<div class="mut">Nenhum ainda.</div>'}</div></div>`}
return `<div class="row"><h2 style="margin:0">Fiado</h2><span class="sp"></span><span>A receber: <b>${R(sum(S.fiado,owes))}</b></span></div>
<form class="row" id="nf" style="margin:10px 0"><input id="nn" placeholder="Nome da pessoa" style="max-width:320px" autocomplete="off"><button class="p">Criar ficha</button></form>
<div class="grid">${[...S.fiado].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<button class="box" data-a="who" data-v="${p.id}" style="text-align:left;margin:0">${esc(p.name)}<b style="display:block">${owes(p)?R(owes(p)):'Quitado'}</b></button>`).join('')}</div>`}
function vHist(){return `<h2>Dias finalizados</h2>${S.history.map(d=>{const c=calc(d,d.markup);return `<details class="box"><summary><b>${fdate(d.date)}</b> · total ${R(c.total)} <span class="mut">(finalizado em ${fdate(d.closed)} às ${d.time})</span></summary>${L('Vendas',R(c.vendas))}${L('Fiado recebido',R(c.fiado))}${L('Sangrias',R(c.sang))}${L('Lucro líquido aproximado',R(c.liquido))}${L('Dinheiro na gaveta ao fechar',R(c.gaveta))}${L('Deixado no caixa',R(d.left))}
${d.sales.map((s,i)=>saleBox(s,i+1)).join('')}${d.sangrias.map(x=>L(`Sangria: ${esc(x.desc)}`,R(x.value))).join('')}${d.received.map(x=>L(`Fiado pago: ${esc(x.name)}`,R(x.value))).join('')}</details>`}).reverse().join('')||'<div class="box mut">Nenhum dia finalizado ainda.</div>'}`}
const VIEWS={venda:['Produtos',vVenda],vendas:['Vendas do dia',vVendas],sang:['Sangrias',vSang],caixa:['Caixa',vCaixa],fiado:['Fiado',vFiado],hist:['Histórico',vHist]};
function render(){save();$('#nav').innerHTML=Object.entries(VIEWS).map(([k,v])=>`<button data-a="tab" data-v="${k}" class="${tab===k?'on':''}">${v[0]}</button>`).join('');
$('#main').innerHTML=(saveOk?'':'<div class="warn">Este navegador não está salvando os dados. Não feche a página.</div>')+late()+VIEWS[tab][1]();renderCart()}

/* formulário de produto */
function productForm(p){let c=p?.cat??cat,s=p?.sub??sub;
modal(`<b>${p?'Editar produto':'Novo produto'}</b>${field('pn','Nome',p?.name)}${field('pp','Preço (R$). Deixe 0 para digitar na venda',p?num(p.price):'',1)}
<div>Categoria<div class="chips">${cats().map(x=>chip('fcat',x,x===c)).join('')}</div><input id="pc" placeholder="ou digite uma categoria nova" value="${esc(c)}"></div>
<div>Subcategoria (opcional)<div class="chips" id="fsubs">${subs(c).map(x=>chip('fsub',x,x===s)).join('')}</div><input id="ps" value="${esc(s)}"></div>
${p?`<button type="button" class="d" data-a="delp" data-v="${p.id}">Excluir produto</button>`:''}`,()=>{const name=$('#pn').value.trim(),price=cents($('#pp').value||'0'),nc=$('#pc').value.trim();
if(!name)return fail('Digite o nome.');if(isNaN(price))return fail('Preço inválido.');if(!nc)return fail('Escolha ou digite a categoria.');
const data={name,price,cat:nc,sub:$('#ps').value.trim()};p?Object.assign(p,data):S.products.push({id:uid(),...data})},'Salvar')}
function addFiado(p){touch();const date=today();for(const i of S.cart){const e=p.items.find(x=>x.date===date&&x.pid===i.pid&&x.price===i.price);e?e.qty+=i.qty:p.items.push({...i,id:uid(),date})}S.cart=[]}
const findPerson=n=>S.fiado.find(x=>norm(x.name)===norm(n));
function person(name){let p=findPerson(name);if(!p){p={id:uid(),name,items:[],payments:[]};S.fiado.push(p)}return p}
const hhmm=()=>new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});

const A={
tab:v=>{tab=v;if(v==='fiado')who='';render();scrollTo(0,0)},close,
cat:v=>{cat=v;sub='';q='';render()},sub:v=>{sub=v;q='';render()},
pick,less:v=>{for(let k=S.cart.length-1;k>=0;k--)if(S.cart[k].pid===v){if(--S.cart[k].qty<1)S.cart.splice(k,1);break}render()},
inc:v=>{S.cart[v].qty++;render()},dec:v=>{if(--S.cart[v].qty<1)S.cart.splice(v,1);render()},rm:v=>{S.cart.splice(v,1);render()},
clear:()=>confirmar('Esvaziar o carrinho?',()=>S.cart=[]),togglecart:()=>{cartOpen=!cartOpen;renderCart()},
sell:()=>{touch();S.day.sales.push({id:uid(),time:hhmm(),items:S.cart});S.cart=[];render()},
reopen:v=>{if(S.cart.length)return modal('<div>Feche ou esvazie o carrinho atual primeiro.</div>');const k=S.day.sales.findIndex(s=>s.id===v);S.cart=S.day.sales.splice(k,1)[0].items;tab='venda';render()},
delsale:v=>confirmar('Cancelar esta venda?',()=>S.day.sales=S.day.sales.filter(s=>s.id!==v),'Cancelar venda'),
editmode:()=>{editing=!editing;render()},newp:()=>productForm(),editp:v=>productForm(S.products.find(p=>p.id===v)),
delp:v=>confirmar('Excluir este produto? As vendas já feitas continuam guardadas.',()=>S.products=S.products.filter(p=>p.id!==v),'Excluir'),
fcat:(v,b)=>{$('#pc').value=v;$('#ps').value='';b.parentNode.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));$('#fsubs').innerHTML=subs(v).map(x=>chip('fsub',x)).join('')},
fsub:(v,b)=>{$('#ps').value=v;b.parentNode.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b))},
tofiado:()=>modal(`<b>Anotar ${R(tot(S.cart))} no fiado de quem?</b><div class="chips">${S.fiado.map(p=>chip('fwho',p.name)).join('')}</div>${field('fn','Nome da pessoa',S.fiado.find(x=>x.id===who)?.name)}`,()=>{const n=$('#fn').value.trim();if(!n)return fail('Digite o nome.');const p=person(n);addFiado(p);who=p.id;tab='fiado'},'Anotar'),
fwho:v=>$('#fn').value=v,
who:v=>{who=v;render()},addfiado:()=>{tab='venda';render()},
pay:v=>{const p=S.fiado.find(x=>x.id===who);modal(`<b>Pagamento de ${esc(p.name)}</b><div class="mut">Deve ${R(owes(p))}. Pode receber só uma parte.</div>${field('v','Valor recebido (R$)',num(+v),1)}`,()=>{const val=cents($('#v').value);if(!(val>0))return fail('Digite um valor maior que zero.');if(val>owes(p))return fail('É mais do que a pessoa deve.');touch();const id=uid();p.payments.push({id,date:today(),value:val});S.day.received.push({id,pid:p.id,name:p.name,value:val,time:hhmm()})},'Receber')},
delpay:v=>confirmar('Desfazer este pagamento? O valor volta para o fiado.',()=>{S.day.received=S.day.received.filter(x=>x.id!==v);S.fiado.forEach(p=>p.payments=p.payments.filter(x=>x.id!==v))},'Desfazer'),
dropitem:v=>{const p=S.fiado.find(x=>x.id===who),i=p.items.find(x=>x.id===v);if(owes(p)<i.price)return modal('<div>Este item já foi pago. Desfaça o pagamento antes de tirar.</div>');confirmar(`Tirar 1 ${esc(i.name)} da ficha?`,()=>{if(--i.qty<1)p.items=p.items.filter(x=>x!==i)},'Tirar')},
delperson:()=>{const p=S.fiado.find(x=>x.id===who);confirmar(owes(p)?`<b>${esc(p.name)} ainda deve ${R(owes(p))}.</b> Apagar a ficha mesmo assim?`:`Apagar a ficha de ${esc(p.name)}?`,()=>{S.fiado=S.fiado.filter(x=>x!==p);who=''},'Apagar')},
stype:v=>{const d=$('#sd').value,x=$('#sv').value;stype=v;render();$('#sd').value=d;$('#sv').value=x},
delsang:v=>confirmar('Apagar esta sangria?',()=>S.day.sangrias=S.day.sangrias.filter(x=>x.id!==v),'Apagar'),
troco:()=>modal(field('v','Troco no início do dia (R$)',num(S.day.troco),1),()=>{const v=cents($('#v').value);if(isNaN(v))return fail('Valor inválido.');S.day.troco=v}),
markup:()=>modal(field('v','Quanto você vende acima do custo (%)',S.markup),()=>{const v=Number($('#v').value.replace(',','.'));if(!(v>=0))return fail('Número inválido.');S.markup=v}),
closeday:()=>{const c=calc(S.day,S.markup),date=S.day.date||today();modal(`<b>Finalizar o dia ${fdate(date)}</b><div>Total do dia: <b>${R(c.total)}</b><br>Deve ter na gaveta: <b>${R(c.gaveta)}</b></div>${field('v','Quanto vai deixar no caixa para o próximo dia? (R$)','0,00',1)}`,()=>{const left=cents($('#v').value);if(isNaN(left))return fail('Valor inválido.');S.history.push({...S.day,date,closed:today(),time:hhmm(),left,markup:S.markup});S.day={troco:left,sales:[],sangrias:[],received:[]};tab='hist'},'Finalizar')},
backup:()=>{modal(`<b>Backup dos dados</b><div class="mut">Guarde uma cópia de vez em quando.</div><div class="row"><button type="button" data-a="copy">Copiar backup</button>${window.self===window.top?'<button type="button" data-a="download">Baixar arquivo</button>':''}</div><label>Restaurar: cole o backup<textarea id="bt" rows="4"></textarea></label><label>ou escolha o arquivo<input type="file" id="bf" accept=".json,.txt"></label>`,()=>{let d;try{d=JSON.parse($('#bt').value)}catch(e){return fail('Backup inválido.')}if(!d||!d.products||!d.day||!d.history||!d.fiado||!d.cart)return fail('Backup inválido.');S=d;who=''},'Restaurar');
$('#bf').onchange=async e=>$('#bt').value=await e.target.files[0].text()},
copy:(v,b)=>{const t=JSON.stringify(S);const manual=()=>{$('#bt').value=t;$('#bt').select();b.textContent='Selecionado: copie com Ctrl+C'};try{navigator.clipboard.writeText(t).then(()=>b.textContent='Copiado!',manual)}catch(e){manual()}},
download:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='backup-caixa-'+today()+'.json';a.click()}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b.dataset.v,b)});
document.addEventListener('submit',e=>{e.preventDefault();const id=e.target.id;
if(id==='mf'){const fn=onOk;if(fn&&fn()!==false){if(onOk===fn)close();render()}}
if(id==='nf'){const n=$('#nn').value.trim();if(n){who=person(n).id;render()}}
if(id==='sf'){const desc=$('#sd').value.trim(),v=cents($('#sv').value);if(!desc||!(v>0)){$('#serr').textContent='Preencha o motivo e um valor maior que zero.';return}touch();S.day.sangrias.push({id:uid(),desc,value:v,type:stype,time:hhmm()});render()}});
document.addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;$('#grid').innerHTML=grid()}});
document.addEventListener('change',e=>{const t=e.target,v=t.dataset.v;
if(t.dataset.c==='cq'){const n=parseInt(t.value,10);if(n>0)S.cart[v].qty=n;else if(n===0)S.cart.splice(v,1);save();setTimeout(render)}
if(t.dataset.c==='price'){const c=cents(t.value),p=S.products.find(x=>x.id===v);if(!isNaN(c))p.price=c;t.value=num(p.price);save()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
addEventListener('storage',e=>{if(e.key===KEY){close();load();render()}});
render();
