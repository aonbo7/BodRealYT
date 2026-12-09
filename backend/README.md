# خادم بود الذكي (`Bod Real — Cloudflare Workers Backend`)

تم نشر هذا الخادم فعليًا على حسابك في Cloudflare ويعمل الآن على الرابط المباشر:
**`https://bodreal-chat-api.bodrealyt.workers.dev`**

---

## الموارد والخدمات المربوطة على Cloudflare
- **Worker:** `bodreal-chat-api` (مع تفعيل `Workers Observability` — Logs & Traces في [wrangler.jsonc](wrangler.jsonc))
- **Cloudflare Workers AI (`env.AI`):** يعمل مباشرة بنموذج `@cf/google/gemma-4-26b-a4b-it` السريع بدون الحاجة لأي مفتاح API خارجي، مع مخرجات طبيعية بشخصية بود الحساوية (صيغة متكلم مباشرة)، وحماية متوازنة (`Hard-Block + Output Guard + LLM Scope`) تحصر النقاش في الألعاب والبثوث وقناة `@BodRealYT` ومحطة 404، وكتابة KV غير معطِّلة عبر `ctx.waitUntil()` (مع دعم اختياري لـ `GEMINI_API_KEY` أو `OPENAI_API_KEY` إذا أضفتها كـ Secrets لاحقًا).
- **Cloudflare KV (`env.BOD_STORE` — `BOD_STATION_KV`):** يحفظ عدّاد زوار المحطة العالمي، إحصائيات المحادثات، لوحة متصدري لعبة رصيف بود العالمية، وكاش قناة Kick لمدة 45 ثانية، بالإضافة لتقييد معدل الطلبات (`Rate Limiting`).

---

## نقاط النهاية المتاحة (`API Endpoints`)
- `GET /health` — حالة الخادم ونموذج الذكاء الاصطناعي وربط KV والزيارات الإجمالية.
- `POST /chat` — محادثة حرة بلهجة بود السعودية مع ذاكرة حوار ومعرفة بيانات `@BodRealYT` و`Kick` والتحكم بتعابير وحركات وأوامر المحطة عبر JSON.
- `GET /stats` — الإحصائيات العالمية وأفضل 10 متصدرين.
- `POST /visit` — تسجيل زيارة جديدة للمحطة في Cloudflare KV.
- `GET /leaderboard` و `POST /leaderboard` — قراءة وتحديث لوحة المتصدرين العالمية للعبة `BOD Runner 404`.
- `GET /kick` — وسيط Edge Cache لقناة `bodrealyt` على Kick لتجاوز قيود المتصفح وعرض أحدث البثوث.

---

## إعادة النشر بعد التعديل (`Cloudflare CLI`)
من مجلد `backend/`:
```bash
cd backend
npx wrangler deploy
```

وللتطوير المحلي السريع:
```bash
node backend/local-server.mjs
```
أو إضافة مفتاح Gemini اختياريًا ليتفوّق على Workers AI:
```bash
npx wrangler secret put GEMINI_API_KEY
```
