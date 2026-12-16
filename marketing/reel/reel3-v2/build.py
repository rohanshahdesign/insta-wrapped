import json
t = open('reel4.template.html').read()
t = t.replace('/*TIMING*/null', json.dumps(json.load(open('vo/timing.json'))))
t = t.replace('/*WORDS*/null', json.dumps(json.load(open('vo/words.json'))))
open('reel4.html', 'w').write(t)
