"""Run the user's locally installed Hunyuan3D-2mini, writing only into this repo.

ai3d/.venv/Scripts/python.exe scripts/generate-character-shape.py aventureiro
Requires the local ai3d checkout and cached Tencent model; no hosted inference API.
"""
import argparse
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AI3D = Path(os.environ.get('EOLICA_AI3D_HOME', Path.home() / 'dev/ai3d'))
sys.path.insert(0, str(AI3D / 'Hunyuan3D-2'))
os.environ.setdefault('HF_HUB_OFFLINE', '1')
import torch
from PIL import Image
from hy3dgen.rembg import BackgroundRemover
from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline, FloaterRemover, DegenerateFaceRemover


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('characters', nargs='+')
    parser.add_argument('--resolution', type=int, default=384)
    args = parser.parse_args()
    out = ROOT / 'tmp/characters-v3'; out.mkdir(parents=True, exist_ok=True)
    started = time.time()
    print('Loading cached image-to-3D model', flush=True)
    pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained('tencent/Hunyuan3D-2mini', subfolder='hunyuan3d-dit-v2-mini-turbo', use_safetensors=True, device='cuda')
    pipe.enable_flashvdm(topk_mode='merge')
    print(f'Model loaded in {time.time()-started:.1f}s', flush=True)
    remover = BackgroundRemover()
    for name in args.characters:
        image = Image.open(ROOT / f'art/concept/characters-v3/{name}-front.png').convert('RGBA')
        # Normalize alpha with the installed foreground segmenter; generated images
        # can retain a semi-transparent studio halo despite requesting a cutout.
        image = remover(image.convert('RGB'))
        image.save(out / f'{name}-input.png')
        tick = time.time()
        mesh = pipe(image=image, num_inference_steps=5, octree_resolution=args.resolution, num_chunks=6000, generator=torch.manual_seed(12345), output_type='trimesh')[0]
        mesh = DegenerateFaceRemover()(FloaterRemover()(mesh))
        # The model can hallucinate detached copies behind the figure. The
        # held equipment is connected through the hands in these references.
        mesh = max(mesh.split(only_watertight=False), key=lambda part: len(part.faces))
        mesh.export(out / f'{name}-shape.glb')
        print(f'{name}: {len(mesh.faces)} faces, {time.time()-tick:.1f}s, bounds={mesh.bounds.tolist()}', flush=True)


if __name__ == '__main__':
    main()
