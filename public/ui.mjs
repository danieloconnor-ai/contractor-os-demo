// Only the application supplies element and attribute names. Data is text.
const tags=new Set('section aside div span strong p h2 h3 ol li b br a button canvas small progress details summary figure figcaption'.split(' '));
const attributes=new Set('id class role tabindex target rel hidden max value aria-label aria-hidden aria-current aria-describedby data-review data-report data-action data-vote'.split(' '));
const templates=new WeakSet();
export function h(tag,attrs={},...children){
 if(!tags.has(tag))throw Error('Invalid display element');
 for(const name of Object.keys(attrs))if(!attributes.has(name))throw Error('Invalid display attribute');
 const template=Object.freeze({tag,attrs:Object.freeze({...attrs}),children:Object.freeze(children.flat(Infinity).filter(x=>x!=null&&x!==false))});
 templates.add(template);
 return template;
}
function build(node,doc){
 if(typeof node==='string'||typeof node==='number')return doc.createTextNode(String(node));
 if(!templates.has(node))throw Error('Expected text or a UI template');
 const element=doc.createElement(node.tag);
 for(const [name,value] of Object.entries(node.attrs))if(value!=null)element.setAttribute(name,String(value));
 element.append(...node.children.map(child=>build(child,doc)));
 return element;
}
export function renderInto(target,...children){
 target.replaceChildren(...children.flat(Infinity).filter(x=>x!=null&&x!==false).map(child=>build(child,target.ownerDocument)));
}
export const line=(label,value)=>h('div',{class:'line'},h('span',{},label),h('strong',{},value));
export const meter=(label,value,max)=>h('div',{},label,h('progress',{'aria-label':label,max,value}));
export const historyList=entries=>[h('h3',{},'Job history'),h('ol',{},entries.map(text=>h('li',{},text)))];
