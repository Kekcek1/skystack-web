# Проверка веб-версии SKYSTACK

Дата: 11.11.2026  
Среда: Windows 11, Node.js 24.22.1, Chrome 156.0.8078.80 (headless).
Android-проект `G:\games\Google_Play\SKYSTACK` не изменялся.

## 1. Синтаксис

```powershell
Get-ChildItem js\*.js, sw.js, server.mjs | ForEach-Object { node --check $_.FullName }
```

Результат: **13/13 файлов без ошибок**.

## 2. Игра в браузере (file://)

Проверено через Chrome DevTools Protocol на `index.html`:

| Проверка | Результат |
|---|---|
| Загрузка приложения, canvas, игровой цикл | PASS |
| 12 скинов в данных | PASS |
| Старт забега, базовый блок | PASS |
| 8 идеальных блоков подряд | 44 очка, серия 8, 9 блоков |
| Завершение забега, экран результата | PASS |
| Начисление монет | PASS |
| Открытие скина за монеты (20 000 → 14 000) | PASS |
| Локальный топ-10 | PASS |
| Вкладка «Глобальный» без сервера | показывает пояснение, без ошибок |
| Переключение RU → EN | PASS |
| Ошибки JavaScript | не обнаружены |

Итог: **ALL CHECKS PASSED**.

## 3. Интеракции

| Проверка | Результат |
|---|---|
| Пауза и продолжение | PASS |
| Постановка блока клавиатурой (Space) | 1 → 2 блока |
| Демо-rewarded: кнопка награды заблокирована | PASS |
| Награда после 3 секунд, overlay закрывается | PASS |
| Удвоение монет (7 → 14) | PASS |
| Открытие скина за демо-рекламу | PASS |
| Сохранение рекорда/скина/языка после перезагрузки | PASS |
| Сброс прогресса (язык, звук, рекорд, монеты, скин) | PASS |
| Ширина 320 px | без горизонтального переполнения |
| Ширина 1920 px | без переполнения, canvas 1920 px |
| Смена 1440 → 1920 → 390 | canvas и игровое поле пересчитываются |

Итог: **INTERACTION CHECKS PASSED**.

## 4. HTTP, PWA и глобальный топ

Сервер: `node server.mjs --port 8787`. Порт локальный.

| Проверка | Результат |
|---|---|
| `http://127.0.0.1:8787/` | 200, HTML |
| manifest | 200, `application/manifest+json` |
| `Page.getInstallabilityErrors` | `[]` |
| `Page.getAppManifest` | manifest найден, ошибок нет |
| Service worker | `activated`, scope `/` |
| Свежий профиль: кэш оболочки | 24 файла, `controller=true` |
| Установка PWA | `Page.getInstallabilityErrors` → `[]` |
| Отправка счёта из игры | PASS |
| Место в топе на экране результата | `Глобальный топ: #N` |
| Своя запись в глобальной таблице | PASS |
| Офлайн-перезагрузка из service worker | PASS |
| Офлайн `privacy.html` и `privacy.css` | PASS |
| Переход на privacy не ломает кэш `index.html` | PASS |

Итог: **SERVED CHECKS PASSED**.

## 5. API

```text
GET  /api/leaderboard?limit=3  → 200, entries, total
POST /api/leaderboard           → ok=true, rank, total, best
```

| Негативный тест | Результат |
|---|---|
| Ник `x` | 400 |
| Счёт `"lots"` | 400 |
| `/server/data/leaderboard.json` | 404 |
| `/%2e%2e/%2e%2e/Windows/win.ini` | 404 |
| `HEAD /` | 200 + CSP |
| API Cache-Control | `no-store` |

## 6. Скриншоты

- `screenshots/menu-desktop.png` — 1440×900
- `screenshots/game-desktop.png` — 1440×900
- `screenshots/gameover-desktop.png` — 1440×900
- `screenshots/skins-desktop.png` — 1440×900
- `screenshots/leaders-desktop.png` — 1440×900
- `screenshots/settings-desktop.png` — 1440×900
- `screenshots/skin-dialog-desktop.png` — 1440×900
- `screenshots/ad-demo-desktop.png` — 1440×900
- `screenshots/leaders-global-desktop.png` — 1440×900
- `screenshots/menu-mobile.png` — 390×844
- `screenshots/game-mobile.png` — 390×844
- `screenshots/gameover-mobile.png` — 390×844
- `screenshots/skins-mobile.png` — 390×844
- `screenshots/leaders-mobile.png` — 390×844
- `screenshots/pause-desktop.png` — 1440×900
- `screenshots/offline-desktop.png` — офлайн-загрузка

## 7. Ожидаемые предупреждения

- PWA и service worker проверены на `http://localhost:8787` (безопасный
  контекст). На телефоне по LAN-адресу `http://192.168...` игра работает,
  но установка PWA и офлайн-кэш требуют HTTPS — это политика браузеров.
- При открытии `index.html` напрямую Chrome блокирует `manifest.webmanifest`
  для `file://` (CORS). Это ограничение браузера; PWA проверялась на
  `http://localhost:8787`.
- При проверке офлайн-режима в консоли остаётся `net::ERR_INTERNET_DISCONNECTED`
  от намеренно отключённой сети; приложение при этом загружается из кэша.
