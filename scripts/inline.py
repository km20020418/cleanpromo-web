# 업데이트용: 앱 화면 파일에 스크립트를 모두 넣어 한 파일로 만든다
import re, sys
src, dst = sys.argv[1:3]
h = open(src, encoding='utf-8').read()
def rep(m):
    js = open('www/' + m.group(1), encoding='utf-8').read().replace('</script', '<\\/script')
    return '<script>' + js + '</script>'
h = re.sub(r'<script src="([^"]+)"></script>', rep, h)
open(dst, 'w', encoding='utf-8').write(h)
print('inlined', len(h))
