// The words as they are spoken: made from the text on the screen, so the two can't drift apart.
const say = t => t.replace(/\*\*/g, '').replace(/“\?”/g, 'question mark').replace(/[“”]/g, '').replace(/’/g, "'").replace(/4½ inches/g, 'four and a half inches').replace(/2×4/g, 'two by four').replace(/(\d+)°/g, '$1 degrees').replace(/\b3D\b/g, 'three D');
if (typeof module !== 'undefined') module.exports = { say };
