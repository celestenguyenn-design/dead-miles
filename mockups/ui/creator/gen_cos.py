"""Dead Miles - make the painted wardrobe pieces with Gemini (owner: "I don't want to prompt everything", picked Gemini).
Every wardrobe item (art.js / data.js D.COS) is drawn as an EDIT of the bald Runner (hair/bald.webp) wearing exactly that
item, saved to cos/<key>.png; build.py then cuts each into a layer for doll.js.

The API key is NOT in this file or in the code: it is a network secret on the cloud environment (host
generativelanguage.googleapis.com, header x-goog-api-key), added to requests by the proxy. A dummy value is sent here.

Run from the repo root:   python3 mockups/ui/creator/gen_cos.py            (all missing items)
                          python3 mockups/ui/creator/gen_cos.py cap beanie  (just these)
Then:                     python3 mockups/ui/creator/build.py
Check every picture by eye before shipping: the body, face and feet must not move, only the item may change."""
import base64, io, json, os, sys, time, urllib.request
from PIL import Image

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(SRC, 'cos'); os.makedirs(OUT, exist_ok=True)
MODEL = os.environ.get('GEMINI_IMAGE_MODEL', 'gemini-2.5-flash-image')
URL = f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent'

KEEP = ('Edit the attached image. Keep EVERYTHING exactly the same - same canvas size, same position, same pose, same '
        'bald head, face, eyes, body, green track jacket, leggings, shoes, backpack straps, bandage and watch, same '
        'line style and painted colouring, plain white background. ')
WHERE = {
    'hat': 'Add ONLY this item, worn on the head: {d}. It sits naturally on the bald head and must not cover the eyes.',
    'face': 'Add ONLY this item, worn on the face: {d}. Do not change the eyes, eyebrows or mouth underneath unless the item covers them.',
    'neck': 'Add ONLY this item, worn around the neck: {d}.',
    'back': 'Add ONLY this item, worn on the back, with the parts that stick out visible around the shoulders and sides: {d}.',
    'outfit': 'Replace ONLY the green track jacket and the t-shirt under it with: {d}. Keep the arms and hands exactly where they are.',
}
# key: (slot, description) - descriptions follow the item names in data.js D.COS
ITEMS = {
    'beanie': ('hat', 'a mustard-yellow knit beanie with a cream pom-pom'),
    'cap': ('hat', 'a red baseball cap facing forward'),
    'bucket': ('hat', 'a khaki bucket hat'),
    'hardhat': ('hat', 'a yellow construction hard hat'),
    'beret': ('hat', 'a dark wine-red beret tilted to one side'),
    'frog': ('hat', 'a green frog hat with two big frog eyes on top'),
    'bunny': ('hat', 'a white knit beanie with long pink-lined bunny ears'),
    'pilgrim': ('hat', 'a tall black pilgrim hat with a gold buckle'),
    'feathers': ('hat', 'a headband with a fan of brown, orange and red turkey feathers'),
    'pietin': ('hat', 'a silver pie tin worn upside down as a helmet, tied with string'),
    'santa': ('hat', 'a red Santa hat with white fur trim and a pom-pom'),
    'wardencap': ('hat', "a navy toll-booth warden's peaked cap with a gold badge"),
    'ashcrown': ('hat', 'a charred dark-grey crown of burnt twigs with tiny glowing orange embers'),
    'catears': ('hat', 'a dark grey knit beanie with two cat ears'),
    'crown': ('hat', 'a gold paper crown'),
    'halo': ('hat', 'a softly glowing golden halo floating above the head'),
    'propeller': ('hat', 'a colourful propeller beanie'),
    'chef': ('hat', "a tall white chef's hat"),
    'cowboy': ('hat', 'a brown cowboy hat'),
    'frogcap': ('hat', 'a green frog beanie with a frog face on the front'),
    'wizard': ('hat', 'a tall purple wizard hat with gold stars'),
    'leafcrown': ('hat', 'a crown of orange, red and yellow autumn leaves'),
    'turkeyhat': ('hat', 'a funny hat shaped like a roast turkey'),
    'strawhat': ('hat', 'a frayed scarecrow straw hat'),
    'antlers': ('hat', 'a headband with brown reindeer antlers'),
    'elfhat': ('hat', 'a green elf hat with a bell on the tip'),
    'starhat': ('hat', 'a headband with a big golden Christmas tree-topper star'),
    'round': ('face', 'round wire glasses'),
    'bandana': ('face', 'a red bandana tied over the nose and mouth'),
    'aviators': ('face', 'gold aviator sunglasses with dark lenses'),
    'hearts': ('face', 'pink heart-shaped sunglasses'),
    'gasmask': ('face', 'a dark grey gas mask over the nose and mouth'),
    'starshades': ('face', 'gold star-shaped sunglasses'),
    'mustache': ('face', 'a big bushy brown fake mustache'),
    'glasses3d': ('face', 'paper 3D glasses with one red and one blue lens'),
    'monocle': ('face', 'a gold monocle on one eye'),
    'scarf': ('neck', 'a teal knit scarf'),
    'tags': ('neck', 'silver military dog tags on a chain'),
    'pearls': ('neck', 'a pearl necklace'),
    'harvest': ('neck', 'an orange and brown autumn scarf with a small leaf pin'),
    'stetho': ('neck', 'a doctor\'s stethoscope'),
    'bowtie': ('neck', 'a red bow tie'),
    'chain': ('neck', 'a chunky gold chain'),
    'medal': ('neck', 'a gold medal on a red ribbon'),
    'patched': ('back', 'a brown backpack covered in colourful patches'),
    'camo': ('back', 'a green camouflage backpack'),
    'teddy': ('back', 'a small worn teddy bear hanging from the backpack strap'),
    'lights': ('back', 'a backpack wrapped in glowing fairy lights'),
    'candycane': ('back', 'a big red and white candy-cane bat strapped across the back'),
    'cape': ('back', 'a red hero cape hanging from the shoulders'),
    'batwings': ('back', 'small purple bat wings'),
    'guitar': ('back', 'an electric guitar slung across the back'),
    'jetpack': ('back', 'a small silver jetpack with two thrusters'),
    'cornback': ('back', 'a bundle of dried corn stalks tied on the back'),
    'giftpack': ('back', 'a backpack shaped like a wrapped present with a bow'),
    'denim': ('outfit', 'a blue denim jacket over a white t-shirt'),
    'raincoat': ('outfit', 'a yellow raincoat'),
    'varsity': ('outfit', 'a navy varsity jacket with cream sleeves'),
    'puffer': ('outfit', 'a lavender puffer jacket'),
    'leather': ('outfit', 'a black leather biker jacket with silver zips, a wide collar and a belt at the hem'),
    'apron': ('outfit', "a stained cream butcher's apron over a dark red shirt"),
    'tracksuit': ('outfit', 'a green zip-up track jacket with white stripes on the sleeves'),
    'hawaiian': ('outfit', 'a bright blue Hawaiian shirt with a flower print'),
    'pajamas': ('outfit', 'light blue pajama top with little white stars'),
    'overalls': ('outfit', 'blue denim overalls over a white t-shirt'),
    'trench': ('outfit', 'a tan trench coat with a belt'),
    'labcoat': ('outfit', 'a white lab coat over a light blue shirt'),
    'tux': ('outfit', 'a black tuxedo jacket with a white shirt and black bow tie'),
    'flannel': ('outfit', 'a red and black flannel shirt'),
    'sweater': ('outfit', 'a green ugly Christmas sweater with a reindeer pattern'),
}

def gen(key):
    slot, d = ITEMS[key]
    prompt = KEEP + WHERE[slot].format(d=d) + ' Match the existing art style exactly: thin warm-brown outlines, soft painted shading.'
    im = Image.open(os.path.join(SRC, 'hair', 'bald.webp')).convert('RGB'); buf = io.BytesIO(); im.save(buf, 'PNG')
    body = {'contents': [{'parts': [{'text': prompt}, {'inline_data': {'mime_type': 'image/png', 'data': base64.b64encode(buf.getvalue()).decode()}}]}],
            'generationConfig': {'responseModalities': ['IMAGE']}}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': 'set-by-proxy'})
    with urllib.request.urlopen(req, timeout=180) as r: out = json.load(r)
    for c in out.get('candidates', []):
        for p in c.get('content', {}).get('parts', []):
            data = p.get('inline_data') or p.get('inlineData')
            if data:
                Image.open(io.BytesIO(base64.b64decode(data['data']))).convert('RGB').save(os.path.join(OUT, key + '.png')); return True
    print('  no image:', json.dumps(out)[:300]); return False

if __name__ == '__main__':
    keys = sys.argv[1:] or [k for k in ITEMS if not os.path.exists(os.path.join(OUT, k + '.png'))]
    for i, k in enumerate(keys):
        for attempt in range(3):
            try:
                print(f'[{i + 1}/{len(keys)}] {k}', 'ok' if gen(k) else 'FAILED'); break
            except Exception as e:
                print(f'  {k} error: {e}'); time.sleep(8 * (attempt + 1))
        time.sleep(2)
