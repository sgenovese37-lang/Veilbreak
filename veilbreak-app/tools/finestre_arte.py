"""Misura la finestra dell'illustrazione di ogni carta (fase 7) per il contorno della rarità.
Uso (dalla cartella veilbreak-app): python3 -I tools/finestre_arte.py   → scrive finestre.mjs  {id: [sinistra, alto, destra, basso] in %}"""
import json, cv2, numpy as np
pos = json.load(open('assets/carte-pulite/posizioni.json'))
def peaks(prof, lo, hi, n, k=2.0):
    m = prof.mean()
    return [i for i in range(max(2, lo), min(n - 2, hi)) if prof[i] == prof[i-2:i+3].max() and prof[i] > m * k]
res = {}
for cid, p in pos.items():
    im = cv2.imread('assets/carte-pulite/' + p['file'])
    if im is None: continue
    h, w = im.shape[:2]
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    gy = np.abs(cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3))
    py = gy[:, int(w*.3):int(w*.7)].mean(axis=1)
    tops = peaks(py, int(h*.105), int(h*.16), h)
    top = max(tops) if tops else int(h*.133)
    bots = peaks(py, int(h*.45), int(h*.70), h, 2.4)
    bot = min(bots) if bots else int(h*.6)
    gx = np.abs(cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3))
    px = gx[top + 20:bot - 20, :].mean(axis=0)
    lefts = peaks(px, int(w*.02), int(w*.10), w, 1.8)
    rights = peaks(px, int(w*.90), int(w*.98), w, 1.8)
    left = min(max(max(lefts) if lefts else int(w*.05), int(w*.04)), int(w*.065))
    right = max(min(min(rights) if rights else int(w*.95), int(w*.96)), int(w*.935))
    res[cid] = [round(left / w * 100, 1), round(top / h * 100, 1), round(right / w * 100, 1), round(bot / h * 100, 1)]
open('finestre.mjs', 'w').write("// Generato da tools/finestre_arte.py: finestra dell'illustrazione di ogni carta [sinistra, alto, destra, basso] in %.\nexport const artWindows = " + json.dumps(res) + ";\n")
print(len(res), {k: res[k] for k in ['1', '2', '3', '31', '45', '61', '91', '118']})
