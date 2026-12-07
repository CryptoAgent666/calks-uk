# GA4: события калькуляторов и чистка ботов (3 декабря 2026)

Свойство GA4 calks.uk — `532484502`, поток `G-7ZTS02YTBC`. Сервисный аккаунт DATA_HUB только читает,
поэтому всё ниже делается руками в интерфейсе GA4 и Cloudflare.

## Какие события шлёт сайт

Код: `src/scripts/analytics.ts`, отправка через `gtag` из `src/layouts/Layout.astro`, так что Consent
Mode v2 действует так же, как для `page_view` (в UK/EEA до согласия — пинги без cookie).

| Событие | Когда | Параметры |
|---|---|---|
| `calculator_use` | первый реальный ввод в калькулятор за просмотр страницы: набор, выбор в списке, кнопка | `calculator` (slug), `input_type` (number / text / select / checkbox / radio / range / date / button) |
| `next_calc_click` | клик по ссылке «Next calculation» под результатом или «Related Calculators» в сайдбаре | `calculator`, `target_calculator`, `placement` (`below_result` / `sidebar`), `position` (1–6) |
| `share_click` | кнопки ShareRow | `calculator`, `method` (`copy_link` / `native_share` / `print` / `embed`) |

Введённые числа никуда не уходят: в событиях только slug и тип действия. `page_location` и
`page_referrer` очищаются от query-строки калькулятора; остаются только `utm_*`, `gclid`, `gbraid`,
`wbraid`, `dclid`, `msclkid`, `_gl` и `q` (поиск по сайту). До этой правки GA4 получал, например,
`/calculator/income-tax-calculator/?salary=25%2C353.25`.

## Что сделать в GA4 (5 минут, после деплоя и первых событий — до 24 часов)

1. **Ключевые события.** Admin → Data display → Events. Когда в списке появятся `calculator_use` и
   `next_calc_click`, включите у них «Mark as key event». `share_click` — по желанию (их будет мало).
   Можно не ждать: Admin → Data display → Key events → New key event → ввести имя события.
2. **Пользовательские параметры**, иначе slug не видно в отчётах. Admin → Data display → Custom
   definitions → Create custom dimension, Scope: Event, по одному на параметр: `calculator`,
   `target_calculator`, `placement`, `method`, `input_type`. Название = имя параметра.
3. **Срок хранения.** Admin → Data collection and modification → Data retention → Event data
   retention: 14 months (по умолчанию 2 месяца, и Explorations за прошлый сезон будут пустыми).
4. **Page views по истории браузера.** Admin → Data collection and modification → Data streams → поток сайта → Enhanced measurement →
   шестерёнка → Page views → Show advanced settings → снимите «Page changes based on browser history
   events». Сайт многостраничный, эти просмотры ему не нужны; при включённой опции копирование ссылки на
   расчёт раньше могло давать лишний `page_view`. Код это уже обходит, галочка — вторая страховка.

## Боты в GA4

GA4 сам отбрасывает известных ботов из списка IAB, отключить это нельзя, а свой фильтр по стране
сделать нельзя: фильтры данных в GA4 бывают только для внутреннего и девелоперского трафика. Поэтому:

- **Для чтения отчётов.** В Reports → Acquisition → Traffic acquisition нажмите «Add comparison» →
  Country ≠ Singapore и ≠ China, или Session default channel group = Organic Search. В Explore
  сохраните сегмент «без ботов»: исключить сессии, где Country in (Singapore, China) и Session default
  channel group = Direct. Данные не удаляются, просто не мешают.
- **Свои события ботам не отправляются (с 7 декабря 2026).** С конца ноября клиент из Китая (Windows 10
  Chrome, экран 1440x900 или 1280x900, английский, каждый визит — новый пользователь, ~3 с на странице,
  почти всегда visa-points) давал больше `calculator_use`, чем все посетители из UK: 140 против 104 за
  30 ноя – 6 дек. `looksAutomated()` в `src/scripts/analytics.ts` глушит `calculator_use`,
  `next_calc_click` и `share_click`, если `navigator.webdriver`, HeadlessChrome в UA, часовой пояс
  материкового Китая без китайского языка в браузере или Windows с экраном 1440x900 / 1280x900 вне
  европейского часового пояса (у настоящих UK-посетителей с таким экраном часовой пояс Europe/London).
  Просмотры и сессии этих клиентов в GA4 по-прежнему приходят. Проверка: через пару дней после деплоя
  `calculator_use` из China в GA4 должен упасть почти до нуля; если нет — бот подделывает часовой пояс,
  и нужен другой признак.
- **Недельный отчёт DATA_HUB** (`collectors/server/calks_uk_weekly_report.py`) считает сессии и события
  GA4 без China и Singapore.
- **Чтобы боты не доходили до GA4 вовсе** — правило в Cloudflare, ниже.

## Сингапурский скрейпер: стоит ли резать на Cloudflare

Данные за 28 дней (до 2 декабря 2026):

| | Сессии GA4 | Вовлечённые | Ср. длительность | Просмотры AdSense (30 дн.) | Показы рекламы | Доход |
|---|---|---|---|---|---|---|
| Singapore, Direct | 539 из 2 916 (18%) | 5 | 0,2 с | 292 из 4 469 | 1 | £0,00 |
| China, Direct | 163 | 9 | 3 с | 246 | 15 | £0,00 |
| США, Direct (Ashburn, The Dalles — облака) | 192 | 9 | 4 с | 181 (вся США) | 90 | £0,21 |

Портрет: Windows + Chrome, desktop, одна страница за сессию, круглые сутки, по всем калькуляторам
вперемешку (degree-classification, car-import-duty, fuel-cost…). Органики из Сингапура почти нет.

**Вывод: денег это не стоит и не отнимает.** AdSense уже не показывает этим просмотрам рекламу
(1 показ на 292 просмотра), поэтому дохода от правила не прибавится и не убавится. Что изменится:
GA4 станет чище примерно на 18% сессий, а RPM за просмотр в AdSense — честнее: без Сингапура и Китая
он £4,09 вместо £3,60, при том же доходе. Риск для аккаунта AdSense низкий: Google сам не отдаёт
этому трафику рекламу.

Если делать (бесплатный план, одно из 5 правил):

1. Cloudflare → calks.uk → Security → Analytics: фильтр Country = Singapore, посмотреть ASN и
   User-Agent. Если всё идёт из одной-двух облачных сетей, лучше правило по ASN, а не по стране.
2. Security → WAF → Custom rules → Create rule:
   `(ip.geoip.country eq "SG" and starts_with(http.request.uri.path, "/calculator/") and not cf.client.bot)`
   (или `ip.geoip.asnum in {…}`), действие **Managed Challenge**, не Block: живой человек пройдёт.
   Путь `/calculator/` оставляет нетронутыми `/app/` (OTA-обновления приложения) и служебные файлы.
3. Не включать Bot Fight Mode целиком: он не настраивается по путям и может мешать приложению
   забирать `/app/latest.json`.
4. Через неделю сверить: в GA4 сессии Singapore / Direct должны упасть почти до нуля, UK Organic —
   не измениться. Если скрейпер переедет в другую страну — правило по ASN.

Порядок важности: сначала ключевые события и параметры (пункты 1–2), правило Cloudflare — по желанию.
