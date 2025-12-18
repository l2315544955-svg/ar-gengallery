'use server'

import OpenAI from 'openai'

const baseURL = process.env.AIZNT_BASE_URL
const apiKey = process.env.AIZNT_API_KEY
const modelFromEnv = process.env.AIZNT_MODEL

if (!baseURL) {
  console.warn('[AIZNT] Missing AIZNT_BASE_URL environment variable (e.g., https://api.aiznt.com/v1)')
}
if (!apiKey) {
  console.warn('[AIZNT] Missing AIZNT_API_KEY environment variable')
}

const client = new OpenAI({
  baseURL,
  apiKey,
  timeout: 60_000,
})

export type AnalyzeResult = {
  title: string
  material: string
  style: string
  description: string
  designNotes: string
  story: string
}

const DEFAULT_MODEL = modelFromEnv || 'gpt-4o-mini'

const FALLBACK_RESULT: AnalyzeResult = {
  title: 'Spectral Jade Guardian',
  material: 'Synthetic Holographic Jade',
  style: 'Cyber-Traditionalism',
  description:
    'An exquisite fusion of ancient spiritual iconography and futuristic rendering. The translucent texture suggests a data-infused mineral, symbolizing the digitization of faith.',
  designNotes: '采用全息翡翠质感与高折射镶嵌工艺，适合夜间与潮流场景佩戴；边缘倒角与中轴层级结构带来更稳固的成像反射与轻盈配比。',
  story: '灵感源自“护法神”意象与赛博秩序，将传统守护符号以数据晶体重构，寄寓在数位时代中的精神守望。'
}

/**
 * 调用 AIZNT 的 OpenAI 兼容接口，使用稳定的多模态模型进行图像分析（默认 gpt-4o-mini）。
 * @param imageBase64 Data URL（data:image/jpeg;base64,... 或 data:image/png;base64,...）
 */
export async function analyzeImage(imageBase64: string): Promise<AnalyzeResult> { // imageBase64 should be a data URL
  if (!baseURL || !apiKey) {
    console.warn('[AIZNT] Missing config, returning mock result for demo')
    return FALLBACK_RESULT
  }
  if (/openai\.com/i.test(baseURL)) {
    console.warn('[AIZNT] baseURL points to openai.com, returning mock result for demo')
    return FALLBACK_RESULT
  }

  try {
    const completion = await client.chat.completions.create({
      model: DEFAULT_MODEL,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text:
                '你是一名高级奢侈珠宝策展人。请分析这张图像，并仅以 JSON 返回：{ title, material, style, description, designNotes, story }。要求：1) 所有字段中文输出；2) description 为诗意的两句话；3) designNotes 为设计说明（包括材质工艺、佩戴场景、细节亮点等）；4) story 为作品的灵感与背景，50-80字；5) 严格只输出 JSON，不要附加任何说明或 Markdown。'
            } as any,
            {
              type: 'image_url',
              image_url: { url: imageBase64 }
            } as any,
          ],
        },
      ],
      // 如果提供方支持 json_object，则开启它
      response_format: { type: 'json_object' } as any,
      temperature: 0.6,
      max_tokens: 512,
    })

    const content = completion.choices?.[0]?.message?.content?.trim() ?? ''

    // 解析为 JSON
    try {
      const parsed = JSON.parse(content)
      return {
        title: parsed.title ?? 'Untitled Piece',
        material: parsed.material ?? 'Unknown',
        style: parsed.style ?? 'Unknown',
        description: parsed.description ?? '',
      }
    } catch (_e) {
      // 当提供方不支持 response_format 或者模型输出非纯 JSON 时，尝试提取大括号内 JSON
      const match = content.match(/\{[\s\S]*\}/)
      if (match) {
        const fallback = JSON.parse(match[0])
        return {
          title: fallback.title ?? 'Untitled Piece',
          material: fallback.material ?? 'Unknown',
          style: fallback.style ?? 'Unknown',
          description: fallback.description ?? '',
        }
      }
      // 无法解析则返回 Mock
      console.warn('[AIZNT] Model returned non-JSON content, returning mock result for demo')
      return FALLBACK_RESULT
    }
  } catch (err: any) {
    console.error('[AIZNT] analyzeImage error (SDK path):', err?.status ?? err?.code ?? err)
    try {
      const msg = `${err?.message ?? ''} ${err?.status ?? ''} ${err?.code ?? ''}`
      if (String(err?.status) === '503' || /503|model/i.test(msg)) {
        console.warn('[AIZNT] Model ID invalid or service busy')
      }
    } catch {}

    // SDK 路径失败，尝试使用原生 fetch 直接调用 AIZNT 兼容端点
    const endpoint = `${(baseURL || '').replace(/\/+$/, '')}/chat/completions`
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: DEFAULT_MODEL,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: 'You are a luxury jewelry curator. Analyze this image. Return a JSON object with: { title, material, style, description (poetic, 2 sentences) }. If unsure, make a best guess. Output ONLY JSON.' },
                { type: 'image_url', image_url: { url: imageBase64 } },
              ],
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.6,
          max_tokens: 512,
        }),
      })

      if (!resp.ok) {
        const text = await resp.text()
        console.warn(`[AIZNT] fetch not ok ${resp.status}: ${text}. Returning mock result for demo.`)
        return FALLBACK_RESULT
      }
      const data = await resp.json()
      const content = data?.choices?.[0]?.message?.content?.trim?.() ?? data?.choices?.[0]?.message?.content ?? ''

      try {
        const parsed = JSON.parse(content)
        return {
          title: parsed.title ?? 'Untitled Piece',
          material: parsed.material ?? 'Unknown',
          style: parsed.style ?? 'Unknown',
          description: parsed.description ?? '',
        }
      } catch (_e2) {
        const match = String(content).match(/\{[\s\S]*\}/)
        if (match) {
          const fallback = JSON.parse(match[0])
          return {
            title: fallback.title ?? 'Untitled Piece',
            material: fallback.material ?? 'Unknown',
            style: fallback.style ?? 'Unknown',
            description: fallback.description ?? '',
          }
        }
        console.warn('[AIZNT] fetch returned non-JSON content, returning mock result for demo')
        return FALLBACK_RESULT
      }
    } catch (fetchErr: any) {
      console.error('[AIZNT] analyzeImage error (fetch path):', fetchErr)
      return FALLBACK_RESULT
    }
  }
}
