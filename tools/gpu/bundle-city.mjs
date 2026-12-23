import { build } from 'esbuild'
await build({
  entryPoints: ['tools/gpu/city.mjs'],
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  outfile: process.argv[2] || 'city.bundle.mjs',
  plugins: [
    {
      name: 'three',
      setup: (b) =>
        b.onResolve({ filter: /vendor\/three\.js$/ }, () => ({ path: process.cwd() + '/tools/three.js' })),
    },
  ],
})
