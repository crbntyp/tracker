// One barcode reader for every browser, the same approach as scnr. Android
// Chrome has one built in; the rest get ZXing as wasm, loaded only when the
// camera is opened and served from our own build, never a CDN.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { isBarcode } from './food.ts'

type Hit = { rawValue: string; format: string }
type Detector = { detect(source: HTMLVideoElement): Promise<Hit[]> }
type DetectorClass = { new (options: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> }

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']
let pending: Promise<Detector> | null = null

export function getDetector(): Promise<Detector> {
  // A failed load is forgotten, so trying again really tries again.
  pending ??= create().catch((error) => {
    pending = null
    throw error
  })
  return pending
}

async function create(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector
  const supported = (await Native?.getSupportedFormats().catch(() => [])) ?? []
  if (Native && supported.includes('ean_13')) return new Native({ formats: FORMATS.filter((f) => supported.includes(f)) })

  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
  await prepareZXingModule({
    overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) },
    fireImmediately: true,
  })
  return new BarcodeDetector({ formats: FORMATS as never }) as Detector
}

/** UPC-E is a squashed UPC-A. It has to be expanded before it can be looked up. */
function expandUpcE(code: string): string {
  const [ns, a, b, c, d, e, last, check] = code
  const body =
    '012'.includes(last!) ? `${a}${b}${last}0000${c}${d}${e}`
    : last === '3' ? `${a}${b}${c}00000${d}${e}`
    : last === '4' ? `${a}${b}${c}${d}00000${e}`
    : `${a}${b}${c}${d}${e}0000${last}`
  return `${ns}${body}${check}`
}

export function readBarcode(hits: Hit[]): string | null {
  for (const { rawValue, format } of hits) {
    const code = format === 'upc_e' && rawValue.length === 8 ? expandUpcE(rawValue) : rawValue
    if (isBarcode(code)) return code
  }
  return null
}
