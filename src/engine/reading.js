// Scroll offsets carry no text, answers or permission to open an attachment.
export function parseReadingPositions(encoded){
 if(encoded===undefined)return {};
 let positions;try{positions=JSON.parse(encoded);}catch{throw new Error('Позиции чтения повреждены.');}
 if(!positions||typeof positions!=='object'||Array.isArray(positions)||Object.keys(positions).length>64)throw new Error('Позиции чтения повреждены.');
 for(const [id,offsets]of Object.entries(positions))if(!/^[a-z][a-z0-9-]{0,79}$/.test(id)||!Array.isArray(offsets)||offsets.length!==8||offsets.some(n=>!Number.isInteger(n)||n<0||n>1e7))throw new Error('Позиции чтения повреждены.');
 return positions;
}
