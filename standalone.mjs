import { readFileSync as read, writeFileSync as write } from 'node:fs'
const html = read('dist/index.html', 'utf8')
const embed = (url) => read('dist/' + url, 'utf8')
const licenses = ['@fontsource-variable/dm-sans', 'react', 'react-dom', 'scheduler', 'lucide-react']
  .map((pkg) => read('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .concat(read('android/NOTICE.md','utf8'))
  .join('\n')
const packed = html
  .replace(
    /<link rel="icon" href="(.+?)"\s*\/>/,
    (_, url) =>
      '<link rel="icon" href="data:image/svg+xml;base64,' +
      Buffer.from(embed(url)).toString('base64') +
      '"/>',
  )
  .replace(
    /<script [^>]*src="(.+?)"><\/script>/,
    (_, url) => '<script type="module">' + embed(url).replaceAll('</script', '<\\/script') + '</script>',
  )
  .replace(/<link rel="stylesheet" [^>]*href="(.+?)">/, (_, url) => '<style>' + embed(url) + '</style>')
  .replace('</html>', () => '<!--\n' + licenses.replaceAll('--', '—') + '\n-->\n</html>')
write('Nido.html', packed)
