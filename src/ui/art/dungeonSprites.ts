// Forest and lair creatures: ink silhouettes, one hard right-hand shadow.
import type { Sprite } from './sprites';

const INK = 'stroke="var(--ink)" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"';
const p = (d: string, color: string): string => `<path d="${d}" fill="var(--${color})"/>`;
const shade = (d: string, color: string): string => `<path d="${d}" fill="var(--${color})" stroke="none"/>`;
function eyes(x: number, y: number, size = 12, color = 'eye'): string {
  return `<ellipse cx="${x}" cy="${y}" rx="${size}" ry="${size * 1.15}" fill="var(--${color})"/><ellipse cx="${x + size * 2.5}" cy="${y - 3}" rx="${size}" ry="${size * 1.15}" fill="var(--${color})"/>
  <g fill="var(--ink)" stroke="none"><circle cx="${x - 4}" cy="${y}" r="${size * .42}"/><circle cx="${x + size * 2.5 - 4}" cy="${y - 3}" r="${size * .42}"/></g>`;
}
function creature(body: string, width: number, w = 260, h = 300, halo = false): Sprite {
  return { viewBox: `0 0 ${w} ${h}`, width, body:
    `<ellipse cx="${w / 2}" cy="${h - 14}" rx="${w * .36}" ry="11" fill="var(--ink)" opacity=".45"/>
    ${halo ? `<circle cx="${w / 2}" cy="${h * .48}" r="${w * .42}" fill="var(--skl)" opacity=".12" class="glow"/>` : ''}
    <g class="breathe" ${INK}>${body}</g>` };
}

const BROTO = creature(
  p('M123 193C98 217 100 247 122 274H151C122 246 142 226 145 199Z', 'cloak-d')
  + p('M124 254C88 214 45 229 35 249 64 277 101 277 124 254Z', 'cloak')
  + p('M140 254C169 218 209 224 226 240 208 267 171 278 140 254Z', 'cloak')
  + p('M210 123C211 64 173 45 122 60 84 66 67 99 36 116L65 140 41 164C85 200 160 202 191 165Z', 'poison')
  + shade('M159 57C198 65 219 104 198 147 187 174 166 185 139 190 165 160 177 102 159 57Z', 'cloak')
  + p('M38 116L118 134 42 164 65 140Z', 'ink')
  + p('M57 123L74 126 66 144Z M87 131L104 134 93 151Z', 'steel')
  + eyes(93, 97, 14)
  + p('M48 170C51 184 60 188 58 197A9 9 0 0140 195C40 186 46 180 48 170Z', 'poison'), 11);

const CASCA = creature(
  '<path d="M75 233L55 273H82L100 240M145 236L136 277H165L180 235M207 225L229 265H208" fill="none" stroke="var(--wood-d)" stroke-width="15"/>'
  + p('M68 169C63 105 99 70 158 76 208 81 235 123 227 214L197 243H97Z', 'wood')
  + shade('M157 76C208 81 235 123 227 214L197 243H164C191 188 188 115 157 76Z', 'wood-d')
  + '<path d="M115 89L106 124 119 157 109 204M165 81L159 112 171 140" fill="none" stroke-width="4"/>'
  + p('M111 79C144 49 178 56 193 78L178 94 139 86 119 101Z', 'cloak')
  + p('M83 167C52 139 21 163 23 202 30 237 75 246 103 221L113 197Z', 'wood-l')
  + eyes(45, 183, 12)
  + '<path d="M27 215L53 222M33 161L25 145M72 159L78 143" fill="none" stroke-width="4"/>', 12);

const ESPINHEIRO = creature(
  '<path d="M91 235L75 275H48M161 235L179 274H206" fill="none" stroke="var(--wood)" stroke-width="16"/>'
  + p('M53 205L22 194 40 167 18 144 46 126 38 88 75 95 86 57 111 78 139 46 157 77 197 63 194 99 231 111 211 143 237 170 208 190 212 226 174 223 153 249 121 229 88 246 78 219 44 233Z', 'cloak-d')
  + shade('M157 77L197 63 194 99 231 111 211 143 237 170 208 190 212 226 174 223 153 249 143 214 167 172 160 134Z', 'town-musgo-escuro')
  + '<path d="M62 206C33 139 125 88 160 159S80 244 70 182" fill="none" stroke="var(--wood)" stroke-width="10"/>'
  + eyes(83, 145, 16)
  + p('M72 180Q100 194 125 174L118 197 82 201Z', 'ink')
  + p('M85 187L96 190 91 201Z', 'steel'), 12);

const ENT = creature(
  '<path d="M86 212L60 275H21M160 211L184 277H222" fill="none" stroke="var(--wood-d)" stroke-width="25"/>'
  + p('M67 109L31 127 11 194 31 209 49 164 77 154Z', 'wood')
  + p('M178 112L214 144 236 203 211 216 189 166 170 153Z', 'wood-d')
  + p('M71 65L85 38 76 12 103 29 127 14 147 34 175 18 167 59 188 91 174 232 144 246 127 222 100 244 64 226Z', 'wood')
  + shade('M147 34L175 18 167 59 188 91 174 232 144 246 134 222 146 143 134 83Z', 'wood-d')
  + p('M71 65L85 38 103 48 127 31 145 48 165 37 167 65 147 84 131 66 112 86 94 68 76 87Z', 'cloak')
  + eyes(91, 108, 14)
  + '<path d="M78 90L102 96M122 92L148 83M85 167L113 179 140 162M111 197L107 222" fill="none" stroke-width="5"/>', 15, 260, 300, true);

const MAE_RAIZ = creature(
  p('M100 183C34 200 61 286 19 328L15 349 60 341 106 283 119 327 144 348 162 325 190 348 220 325 251 348 293 343 336 355 342 334C292 296 310 217 257 184Z', 'wood-d')
  + p('M92 173C50 130 37 84 54 46L76 83 104 102 105 43 127 20 141 75 167 101 201 74 227 18 232 70 216 104 263 78 285 46 296 74 284 116 251 171 264 228 234 288 130 293 88 246Z', 'wood')
  + shade('M227 18L232 70 216 104 263 78 285 46 296 74 284 116 251 171 264 228 234 288 198 288 215 216 204 158Z', 'wood-d')
  + p('M121 171C132 143 153 151 172 166 191 141 224 155 228 182L221 219 174 265 131 225Z', 'poison')
  + shade('M196 159C231 157 235 184 221 219L174 265 173 242 204 211Z', 'cloak')
  + p('M162 190L177 178 191 191 186 213 175 226 161 211Z', 'lamp')
  + '<path d="M105 115L139 126M189 126L224 111" fill="none" stroke-width="9"/>'
  + eyes(128, 137, 14)
  + '<path d="M106 196C72 266 168 240 148 305L126 344M250 194C281 257 185 271 222 324L245 345" fill="none" stroke="var(--wood-l)" stroke-width="16"/>'
  + p('M91 151C66 148 57 131 62 113 84 112 97 128 91 151Z M238 144C235 120 254 108 272 112 272 132 255 145 238 144Z', 'cloak')
  + '<circle cx="175" cy="199" r="38" fill="var(--lamp)" opacity=".08" stroke="none" class="glow"/>', 21, 360, 370, true);

const SALAMANDRA = creature(
  p('M208 133C257 155 283 107 278 70 306 91 315 130 285 159L228 181Z', 'atk')
  + p('M116 129L122 103 143 114 155 82 171 105 194 84 204 111 226 107 222 142Z', 'flame')
  + p('M72 151C72 111 107 106 149 119L203 130C238 136 256 162 236 187L108 194Z', 'atk')
  + shade('M166 123L203 130C238 136 256 162 236 187L162 191 184 169Z', 'atk-d')
  + p('M92 179L75 207H113L128 181M197 180L190 207H226L229 181', 'atk-d')
  + p('M106 139C88 117 47 112 27 135L13 160 29 179 80 182 113 160Z', 'atk')
  + p('M22 161L79 169 64 181 29 179Z', 'flame-core')
  + eyes(47, 143, 12)
  + '<path d="M33 125L60 131M23 164L48 167" fill="none" stroke-width="4"/>', 13, 320, 230);

const GUARDA = creature(
  p('M73 222L66 278H102L116 226M144 225L154 278H191L178 218Z', 'stone-near')
  + p('M72 116L37 133 21 205 44 214 70 177 91 151M177 119L216 139 238 210 211 224 187 179 163 153Z', 'stone-mid')
  + p('M78 116H176L196 209 169 242H89L61 207Z', 'stone-near')
  + shade('M135 116H176L196 209 169 242H137Z', 'stone-mid')
  + p('M91 39L153 26 181 53 175 105 146 126 88 108 67 73Z', 'helm')
  + shade('M153 26L181 53 175 105 146 126 135 98 144 62Z', 'stone-near')
  + p('M77 70L162 64 155 83 85 89Z', 'ink')
  + '<path d="M93 77L119 75M131 74L149 72" stroke="var(--flame-core)" stroke-width="6"/>'
  + '<path d="M130 133L119 165 140 180 127 215" fill="none" stroke="var(--flame)" stroke-width="9"/>'
  + '<path d="M127 160L133 176" fill="none" stroke="var(--flame-core)" stroke-width="4"/>', 12.5);

const CAVALEIRO = creature(
  '<path d="M32 101L25 276" stroke-width="12"/><path d="M32 101L25 276" stroke="var(--wood)" stroke-width="5"/>'
  + p('M17 105L35 30 48 109 32 124Z', 'flame')
  + p('M29 99L35 53 39 101Z', 'flame-core')
  + p('M104 224L92 278H128L141 225M156 224L170 278H206L191 222Z', 'stone-mid')
  + p('M98 112L72 120 42 174 61 192 108 155M186 116L218 134 233 192 209 207 184 158Z', 'helm')
  + p('M100 109H180L204 225 159 242 88 226Z', 'helm')
  + shade('M148 109H180L204 225 159 242 145 220Z', 'stone-near')
  + p('M98 41L77 16 70 37 86 75 103 82M180 41L210 13 211 40 190 83 177 79Z', 'steel')
  + p('M98 40Q138 14 180 40L190 85 170 116H113L90 85Z', 'helm')
  + shade('M145 27L180 40 190 85 170 116H151Z', 'stone-near')
  + p('M96 65L176 61 169 80 105 85Z', 'ink')
  + '<path d="M107 73L133 71M147 70L165 68" stroke="var(--flame-core)" stroke-width="5"/>'
  + p('M128 139L151 129 175 144 165 178 143 190 127 170Z', 'atk-d')
  + '<path d="M153 140L145 159 157 171" fill="none" stroke="var(--flame)" stroke-width="5"/>', 15, 260, 300, true);

const DRAGAO = creature(
  p('M224 231C290 263 351 225 337 162L360 187C384 264 307 318 236 275Z', 'atk-d')
  + p('M169 160L185 40 240 15 258 90 324 60 307 191 241 239Z', 'atk-d')
  + p('M185 40L203 135 258 90 238 203Z', 'atk')
  + p('M121 171L94 37 43 20 29 100 4 87 24 214 91 244Z', 'atk-d')
  + p('M94 37L84 142 29 100 69 212Z', 'atk')
  + p('M142 140C188 111 245 158 250 228L239 281 176 304 117 270 99 211Z', 'atk')
  + shade('M202 146C239 161 250 194 250 228L239 281 191 300 199 240 184 193Z', 'atk-d')
  + p('M128 199C135 170 165 159 188 185L200 237 179 274 143 268 120 239Z', 'flame')
  + p('M153 197L174 188 186 228 171 251 146 238Z', 'gold')
  + p('M137 263L119 313 83 319 80 302 96 278M215 263L240 304 266 310 261 325 208 324 187 279Z', 'atk-d')
  + p('M110 145C68 138 44 119 36 94L42 73 66 83 91 66 122 84 144 118Z', 'atk')
  + p('M72 78L66 36 89 55 96 79M109 85L121 45 132 61 131 108Z', 'steel')
  + p('M40 110L104 129 81 149 42 136 28 119Z', 'atk-d')
  + p('M42 122L55 128 47 140Z M73 132L85 135 76 145Z', 'steel')
  + eyes(65, 99, 13)
  + '<path d="M49 85L72 92M113 177L88 204 64 213" fill="none" stroke-width="10"/>'
  + '<circle cx="159" cy="219" r="34" fill="var(--flame)" opacity=".1" stroke="none" class="glow"/>', 25, 380, 350, true);

export const DUNGEON_SPRITES: Readonly<Record<string, Sprite>> = {
  broto_venenoso: BROTO, casca_dura: CASCA, espinheiro_bravo: ESPINHEIRO,
  ent_guardiao: ENT, mae_raiz: MAE_RAIZ, salamandra_brasa: SALAMANDRA,
  guarda_cinzas: GUARDA, cavaleiro_draconico: CAVALEIRO, dragao_anciao: DRAGAO,
};
