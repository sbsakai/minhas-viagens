(function(root){
'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const cleanMerchant=s=>String(s||'').trim().replace(/^(?:\d+(?:[.,/-]\d+)*\s*[-:–]?\s+)+/,'').trim();
const key=s=>norm(cleanMerchant(s)).replace(/[^a-z0-9]+/g,' ').trim();
const months={jan:1,fev:2,feb:2,mar:3,abr:4,apr:4,mai:5,may:5,jun:6,jul:7,ago:8,aug:8,set:9,sep:9,out:10,oct:10,nov:11,dez:12,dec:12,de2:12};
const money=/\b(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}\b|\b(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}\b/g;
const total=/\b(?:valor total|valor pago|total a pagar|grand total|amount due|total|valor da venda)\b/;
const avoid=/subtotal|sub total|troco|desconto|tribut|taxa|cnpj|cpf|nsu|arqc|autoriz|parcel|saldo/;
const reject=/via\s+estabelec|via cliente|pagbank|pagseguro|stone|cielo|\brede\b|nota fiscal|cupom fiscal|receipt|cnpj|cpf|nsu|arqc|visa|mastercard|debito|credito|autoriz|total|valor|aprovad|comprovante|terminal|^\W*\d|\d{2}[:/]\d{2}|\b(?:rua|avenida|cep)\b/;
// PaddleOCR sometimes reads "$" as "s" or "&". Only correct it before a monetary amount.
const monetaryText=s=>String(s||'').replace(/(^|[^\p{L}\d])R\s*[s$&＆＄]\s*(?=\d+(?:[.,]\d{3})*[.,]\d{2}(?!\d))/giu,'$1R$ ');
const currencyOf=s=>/US\s*\$|\bUSD\b/i.test(s)?'USD':/(?:^|[^\p{L}\d])R\s*\$|\bBRL\b/iu.test(monetaryText(s))?'BRL':/€|\bEUR\b/i.test(s)?'EUR':'';
// A formatted company identifier is recognizable even if the preceding acronym is wrong.
// Unformatted 14-digit sequences require a company-ID label, to exclude transaction/card IDs.
function companyId(s){const t=String(s||'');const m=t.match(/(?:^|[^\d])(\d{2}\s*\.\s*\d{3}\s*\.\s*\d{3}\s*\/\s*\d{4}\s*[-–—]\s*\d{2})(?!\d)/)||t.match(/\b(?:CNPJ|IPJ|NPJ)\s*:?\s*(\d{14})(?!\d)/i);return m?m[1].replace(/\D/g,''):'';}
function extract(items,memory={}){
 const all=items.map(it=>{const p=it.poly||[],xs=p.map(v=>Number(v[0])),ys=p.map(v=>Number(v[1]));return {text:String(it.text||'').trim(),n:norm(it.text),score:Number(it.score),x:Math.min(...xs),right:Math.max(...xs),y:Math.min(...ys),bottom:Math.max(...ys)}}).filter(it=>it.text&&Number.isFinite(it.x+it.y+it.right+it.bottom));
 const lines=all.filter(it=>it.score>=.78).sort((a,b)=>a.y-b.y||a.x-b.x); const h=Math.max(8,...lines.map(l=>Math.min(80,l.bottom-l.y)));
 const candidates=[]; const near=(a,b)=>Math.abs(a.y-b.y)<=h*1.2 || (b.y>=a.y&&b.y-a.bottom<=h*1.8&&Math.abs(a.x-b.x)<h*10);
 // Some OCR layouts return the currency and amount as separate boxes. Require a nearby marker to the left.
 const detachedMarker=l=>/^\d+(?:[.,]\d{3})*[.,]\d{2}$/.test(l.text)?lines.find(a=>a!==l&&a.score>=.85&&/^r\s*[$s&＆＄]$/iu.test(a.text)&&Math.abs(a.y-l.y)<=h*1.2&&a.right<=l.x+h*.3&&l.x-a.right<=h*6):null;
 for(const l of lines){if(avoid.test(l.n)||companyId(l.text)||/\b(?:auto|snpos|bel|aid)\s*:/i.test(l.text))continue;const label=lines.find(a=>!avoid.test(a.n)&&total.test(a.n)&&near(a,l));const marker=detachedMarker(l);const symbol=currencyOf(l.text)||(marker?'BRL':'');for(const raw of monetaryText(l.text).match(money)||[]){const at=Math.max(raw.lastIndexOf('.'),raw.lastIndexOf(','));const value=Number(raw.slice(0,at).replace(/[.,]/g,'')+'.'+raw.slice(at+1));let rank=total.test(l.n)?4:label?3:symbol?2:0;if(!rank||value<=0)continue;candidates.push({value,rank,score:Math.min(l.score,label?.score??1,marker?.score??1),currency:symbol||currencyOf(label?.text||'')});}}
 candidates.sort((a,b)=>b.rank-a.rank||b.score-a.score);const best=candidates.filter(c=>c.rank===candidates[0]?.rank);let amount=best.length&&best.every(c=>c.value===best[0].value)?best[0].value:null;
 // In a Brazilian card receipt, OCR can mistake the currency symbol for the digit 3.
 // R328,98 is ambiguous: suggest 28,98, but require an explicit user review before saving.
 const brazilianTerminal=lines.some(l=>/\b(?:pagbank|pagseguro)\b/.test(l.n))&&lines.some(l=>/\b(?:venda\s+debito|venda\s+credito|visa\s+electron|visa_electron)\b/.test(l.n));
 let amountReview=null;const ambiguous=lines.filter(l=>l.score>=.85&&/^r\s*3\d+(?:\.\d{3})*,\d{2}$/i.test(l.text));
 if(!candidates.length&&brazilianTerminal&&ambiguous.length===1){const l=ambiguous[0],raw=l.text.replace(/\s+/g,''),digits=raw.slice(2),value=Number(digits.replace(/\./g,'').replace(',','.')),alternate=Number(raw.slice(1).replace(/\./g,'').replace(',','.'));if(Number.isFinite(value)&&value>0&&Number.isFinite(alternate)){amount=value;amountReview={raw:l.text,suggested:value,alternate,score:l.score};}}
 const dates=[];for(const l of lines){let m=l.n.match(/\b(\d{1,2})[/. -](\d{1,2}|[a-z]{3}|de2)[/. -](20\d{2})\b/),iso=l.n.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);let d=iso?`${iso[1]}-${iso[2]}-${iso[3]}`:m?`${m[3]}-${String(months[m[2]]||Number(m[2])).padStart(2,'0')}-${m[1].padStart(2,'0')}`:'';if(d&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d)dates.push({date:d,time:l.n.match(/\b([01]\d|2[0-3]):[0-5]\d\b/)?.[0]||'',score:l.score,corrected:m?.[2]==='de2'});}
 const date=dates.length&&dates.every(d=>d.date===dates[0].date)?dates[0].date:'';
 const ids=lines.filter(l=>companyId(l.text));const cnpj=ids.length&&ids.every(l=>companyId(l.text)===companyId(ids[0].text))?ids[0]:null;
 const valid=l=>{const s=cleanMerchant(l.text);return l.score>=.85&&!reject.test(norm(s))&&!companyId(l.text)&&/^[\p{L}][\p{L} .&'’\-\s]{4,}$/u.test(s)&&s.split(/\s+/).length>=2;};
 const nearby=cnpj?lines.filter(l=>valid(l)&&l.bottom<=cnpj.y+h*.4&&cnpj.y-l.bottom<h*4).sort((a,b)=>b.bottom-a.bottom):[];
 const explicit=lines.filter(l=>l.score>=.85&&/^(?:estabelecimento|razao social|nome fantasia)\s*:/i.test(l.n)).map(l=>cleanMerchant(l.text.split(':').slice(1).join(':'))).filter(Boolean);
 const merchant=explicit.length===1?explicit[0]:nearby.length?cleanMerchant(nearby[0].text).replace(/\s+/g,' '):'';
 const categories=[[/\bhotel\b|\bhospedagem\b/,'Hotel'],[/\bgasolina\b|\bdiesel\b|\bcombustivel\b|\betanol\b/,'Combustível'],[/rent a car|locacao de veiculo|aluguel de carro/,'Aluguel de carro'],[/\bfarmacia\b|\bdrogaria\b/,'Farmácia'],[/\bsupermercado\b/,'Supermercado'],[/\bsaque\b/,'Saque em dinheiro'],[/\brestaurante\b|\blanchonete\b|\brefeicao\b|\bpizzaria\b/,'Alimentação']];
 const matches=categories.filter(([re])=>lines.some(l=>l.score>=.90&&re.test(l.n))).map(x=>x[1]);const merchantKey=key(merchant);const legacy=merchantKey?[...new Set(Object.entries(memory).filter(([k])=>key(k)===merchantKey).map(([,v])=>v))]:[];const remembered=merchantKey&&Object.prototype.hasOwnProperty.call(memory,merchantKey)?memory[merchantKey]:legacy.length===1?legacy[0]:'';
 const currencies=[...new Set([...lines.map(l=>currencyOf(l.text)).filter(Boolean),...best.map(c=>c.currency).filter(Boolean),...(amountReview?['BRL']:[])])];
 if(amountReview&&currencies.length!==1){amount=null;amountReview=null}
 return {amount,amountReview,date,dateCorrected:!!date&&dates.some(d=>d.corrected),time:date?dates.find(d=>d.date===date&&d.time)?.time||'':'',merchant,cnpj:cnpj?companyId(cnpj.text).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5'):'',category:remembered||(matches.length===1?matches[0]:''),categorySource:remembered?'memória':matches.length===1?'texto':'',currency:currencies.length===1?currencies[0]:'',confidence:{amount:amount!==null?amountReview?.score??best[0]?.score??null:null,date:date?dates[0].score:null,merchant:merchant?nearby[0]?.score??null:null},lines:all};
}
root.Receipt={extract,key};if(typeof module!=='undefined')module.exports=root.Receipt;
})(globalThis);
