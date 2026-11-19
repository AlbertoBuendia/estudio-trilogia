import fs from 'node:fs/promises';
import ts from 'typescript';
const source = (await fs.readFile('src/data/studios.ts','utf8')).replace(/import \{ reactive \} from 'vue';/, 'const reactive = (value) => value;').replace(/import assets from '.\/figma-assets.json';/, `const assets = ${await fs.readFile('src/data/figma-assets.json','utf8')};`);
const { outputText } = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
const { studios } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const sql = '-- Initial reference catalog. Edit prices and durations before real bookings. Does not overwrite existing catalog.\n' + studios.map(studio => `insert into public.studios(id,data) values('${studio.id}','${JSON.stringify(studio).replaceAll("'","''")}'::jsonb) on conflict (id) do nothing;`).join('\n');
await fs.writeFile('supabase/seed.sql',sql);
console.log('Generated supabase/seed.sql');
