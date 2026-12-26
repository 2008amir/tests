import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {describe,expect,it,vi} from 'vitest';
const typing=runInNewContext(readFileSync('CBS-quiz-answers/essay-typing.js','utf8')+'\nCBSEssayTyping;',{setTimeout}) as { type:(text:string,write:(s:string)=>void,opts:{level:number;cancelled?:()=>boolean;pause:(ms:number)=>Promise<void>})=>Promise<boolean> };
describe('human-like essay typing',()=>{
 it('types one character at a time at the confirmed 3L pace',async()=>{const write=vi.fn();const pause=vi.fn(async(_ms:number)=>{});expect(await typing.type('ABC',write,{level:3,pause})).toBe(true);expect(write.mock.calls.map(c=>c[0])).toEqual(['A','AB','ABC']);expect(pause).toHaveBeenCalledWith(200);});
 it('stops when a new question supersedes it or the user edits the box',async()=>{let stopped=false;const write=vi.fn();expect(await typing.type('ABC',write,{level:3,cancelled:()=>stopped,pause:async()=>{stopped=true;}})).toBe(false);expect(write).toHaveBeenCalledExactlyOnceWith('A');});
});
