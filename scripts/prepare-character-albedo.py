"""Prepare front/back projection atlases for the 3D reconstruction pipeline.

This is a deterministic texture bake input, not a replacement character illustration.
Alpha-edge colour dilation prevents the black/white streaks in the legacy models.
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def plate(path):
    rgba = np.asarray(Image.open(path).convert('RGBA'))
    mask = rgba[:, :, 3] > 200
    ys, xs = np.where(mask)
    box = (int(xs.min()), int(ys.min()), int(xs.max()+1), int(ys.max()+1))
    rgb = rgba[:, :, :3]
    _, labels = cv2.distanceTransformWithLabels((~mask).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    colors = rgb[mask]
    assert labels.min() >= 1 and labels.max() <= len(colors)
    assert np.array_equal(colors[labels[mask]-1], rgb[mask])
    filled = colors[labels-1]
    filled_rgba=np.dstack([filled,(mask*255).astype(np.uint8)])
    image = Image.fromarray(filled_rgba).crop(box).resize((768, 1152), Image.Resampling.LANCZOS)
    return image, box


def main():
    parser=argparse.ArgumentParser();parser.add_argument('id');args=parser.parse_args()
    directory=ROOT/'art/concept/characters-v3'
    front, fbox=plate(directory/f'{args.id}-front.png')
    back, bbox=plate(directory/f'{args.id}-back.png')
    atlas=Image.new('RGBA',(1536,1152));atlas.paste(front,(0,0));atlas.paste(back,(768,0))
    out=ROOT/'tmp/characters-v3';out.mkdir(parents=True,exist_ok=True)
    atlas.save(out/f'{args.id}-albedo.png')
    rows=[]
    pixels=np.asarray(front)
    for row in pixels:
        inside=row[:,3]>200
        changes=np.diff(np.r_[False,inside,False].astype(np.int8));starts=np.where(changes==1)[0];ends=np.where(changes==-1)[0]
        runs=[(int(a),int(b)) for a,b in zip(starts,ends) if b-a>5]
        if not runs:rows.append([[100,75,50]]*3);continue
        body=min(runs,key=lambda r:abs((r[0]+r[1])/2-384))
        chosen=[runs[0],body,runs[-1]]
        rows.append([np.median(row[a:b,:3],axis=0).astype(int).tolist() for a,b in chosen])
    (out/f'{args.id}-side-palette.json').write_text(json.dumps(rows))
    (out/f'{args.id}-projection.json').write_text(json.dumps({'frontBox':fbox,'backBox':bbox,'width':1536,'height':1152},indent=2))
    print('Prepared albedo atlas',args.id,atlas.size)


if __name__=='__main__':main()
