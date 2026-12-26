import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
const require=createRequire(import.meta.url)
const esbuild=require('esbuild')
const font=(pkg,name)=>readFileSync(join(dirname(require.resolve(pkg+'/package.json')),'files',name+'.woff2')).toString('base64')
const fonts=[
 ['@fontsource-variable/dm-sans','dm-sans-latin-wght-normal','Sans','100 1000'],
 ['@fontsource-variable/fraunces','fraunces-latin-full-italic','Serif','100 900'],
 ['@fontsource/lobster','lobster-latin-400-normal','Script','400']
]
const css=fonts.map(([pkg,name,family,weight])=>'@font-face{font-family:'+family+';font-weight:'+weight+';src:url(data:font/woff2;base64,'+font(pkg,name)+') format("woff2")}').join('\n')
const licenses=['three',...fonts.map(f=>f[0])].map(pkg=>readFileSync(join(dirname(require.resolve(pkg==='three'?pkg:pkg+'/package.json')),pkg==='three'?'../LICENSE':'LICENSE'),'utf8')).join('\n')
const {outputFiles}=await esbuild.build({entryPoints:['src/game.js'],bundle:true,format:'iife',platform:'browser',target:'es2020',nodePaths:process.env.NODE_PATH?.split(':'),write:false,minify:true,legalComments:'none',define:{TEST_BUILD:JSON.stringify(process.argv.includes('--test'))}})
const html=readFileSync('src/shell.html','utf8').replace('/*FONTS*/',()=>css).replace('/*GAME*/',()=>outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('/*LICENSES*/',()=>licenses)
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',html)
console.log('dist/index.html  '+(Buffer.byteLength(html)/1024).toFixed(0)+' KiB')
