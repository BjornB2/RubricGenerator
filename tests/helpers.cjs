const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const {webcrypto} = require('node:crypto');
const source = fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
function app(initialStorage = {}) {
  const nodes = new Map(), saved = new Map(Object.entries(initialStorage));
  const node = selector => {
    if (!nodes.has(selector)) nodes.set(selector,{value:'',textContent:'',innerHTML:'',hidden:false,childNodes:[{}],lastChild:{},children:[],dataset:{},listeners:{},classList:{add(){},remove(){},contains(){return false;},toggle(){}},style:{setProperty(){}},setAttribute(){},removeAttribute(){},addEventListener(type,fn){this.listeners[type]=fn;},querySelector(){return node(selector+' child');},querySelectorAll(){return [];},showModal(){this.open=true;this.modalCount=(this.modalCount||0)+1;},close(){this.open=false;},focus(){},select(){}});
    return nodes.get(selector);
  };
  const context = vm.createContext({crypto:webcrypto,console,Blob,Response,CompressionStream,DecompressionStream,Uint8Array,Map,Set,URL,btoa,atob,setTimeout(){},clearTimeout(){},requestAnimationFrame(){},navigator:{},history:{replaceState(){}},location:{origin:'https://example.test',pathname:'/',hash:''},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},document:{querySelector:node,querySelectorAll(){return [];},addEventListener(){},documentElement:{dataset:{}},body:node('body')},window:{addEventListener(type,fn){this.listeners??={};this.listeners[type]=fn;},matchMedia(){return {matches:false};},confirm(){return true;},scrollTo(){}}});
  vm.runInContext(source.slice(0,source.lastIndexOf('\napplyTheme();')),context);
  return {run:code=>vm.runInContext(code,context),node,context,saved};
}

module.exports={app};
