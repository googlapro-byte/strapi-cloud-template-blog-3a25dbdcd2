# Infra setup — Windows PC + GCP

Це **інструкція оператора** для одноразового налаштування Windows-PC як робочої станції Claude Code з Remote Control. Виконується **через RDP**, по черзі, ~30 хв роботи.

> Архітектурний контекст і обґрунтування — у файлі плану (поза репо). Тут — лише дії.

---

## Що ви отримаєте після цього налаштування

- Claude Code Remote Control крутиться 24/7 на PC, авто-стартує при логіні.
- Mac і телефон підключаються до **тієї самої сесії** — однаковий стан скрізь.
- Локальний RAG (Postgres+pgvector у Docker Desktop) для бази знань.
- Заготовка `.claude/settings.json` з allowlist/asklist і PreToolUse hook — Claude автономно виконує безпечні дії, питає підтвердження для destructive.

---

## Передумови

- Windows 11, 16 ГБ RAM.
- Робочий RDP до PC (вже налаштований — порт прокинутий на роутері).
- Anthropic-акаунт Pro або Max.
- Браузер на PC для `claude login` (інтерактивний OAuth).

---

## Порядок виконання

> **Між кроками 1 і 2 — обов'язковий reboot.** RDP після нього автоматично відновиться, бо Крок 1 не чіпає мережеві служби. Якщо щось пішло не так — RDP-сесія може відвалитись, але Wake-on-LAN/перезавантаження роутера це не виправлять. Тому **перевіряйте, що скрипт пройшов до кінця, перш ніж робити reboot**.

### Крок 0 — Бекап (через RDP)

Скопіюйте на зовнішній диск або в GCS bucket:
- `C:\Users\<you>\Documents`, `Desktop`, `C:\projects` (якщо є).
- Конфіги: `.ssh`, `.gitconfig`, `.npmrc`.

Зробіть експорт списку програм:
```powershell
winget list --export $env:USERPROFILE\Desktop\apps.json
```

### Крок 1 — Оптимізація Windows

PowerShell **під адміністратором** (правий клік на Start → Terminal (Admin)):

```powershell
cd C:\projects\strapi-cloud-template-blog-3a25dbdcd2\infra\windows
# Якщо ExecutionPolicy блокує запуск:
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
.\01-optimize-windows.ps1
```

Очікувано: ~10 строк `[disabled] ...` у жовтому, наприкінці `=== Done ===`.

**Reboot** і ре-підключіться по RDP.

### Крок 2 — Базові інструменти

PowerShell **під адміністратором**:
```powershell
cd C:\projects\strapi-cloud-template-blog-3a25dbdcd2\infra\windows
.\02-install-tools.ps1
```

Скрипт ставить через `winget`: Git, nvm-windows, Python, Docker Desktop, gcloud SDK, Windows Terminal, PowerShell 7, Node.js LTS.

Після завершення:
1. **Reboot.** Docker Desktop потребує WSL2 / Hyper-V компонент після першого встановлення.
2. Запустіть **Docker Desktop** з меню Пуск, прийміть EULA, дочекайтесь «Engine running».
3. Закрийте і відкрийте **новий PowerShell** (PATH оновився).
4. Налаштуйте Node:
   ```powershell
   nvm install lts
   nvm use lts
   node --version
   ```

### Крок 3 — Claude Code CLI

PowerShell **звичайний** (не адмін, бо Claude Code per-user):
```powershell
cd C:\projects\strapi-cloud-template-blog-3a25dbdcd2\infra\windows
.\03-install-claude.ps1
```

Якщо репо ще не клонований — скрипт зробить `git clone` у `C:\projects\strapi-cloud-template-blog-3a25dbdcd2`. Якщо клонований (наприклад, ви виконуєте скрипт уже з нього) — пропустить.

Далі **інтерактивно**:
```powershell
claude login
```

Браузер відкриється → авторизуйтесь Anthropic-акаунтом → закрийте вкладку коли побачите підтвердження.

### Крок 4 — Remote Control як автозапуск

PowerShell **під адміністратором**:
```powershell
cd C:\projects\strapi-cloud-template-blog-3a25dbdcd2\infra\windows
.\04-remote-control-task.ps1
```

Що буде:
- Зареєструє завдання `ClaudeRemoteControl` у Task Scheduler.
- Запустить його одразу.
- Покаже хвіст логу `%USERPROFILE%\.claude\remote-control.log` — там має з'явитись URL/QR для підключення.

Якщо URL не показався — почекайте 10–15 секунд і виконайте:
```powershell
Get-Content $env:USERPROFILE\.claude\remote-control.log -Tail 80
# або
claude remote-control status
```

#### Підключення Mac
1. Claude Code Desktop → Settings → Remote Sessions → Add.
2. Вставити URL або сканувати QR.
3. Сесія `Main Dev` з'являється у списку — відкрити.

#### Підключення телефона
1. Claude app → Settings → Remote Sessions.
2. Якщо ви на тому самому Anthropic-акаунті — `Main Dev` бачимо автоматично.
3. Дозволити пуш-нотифікації (для tool-approvals).

---

## Передача керма Claude-на-PC

Після Кроку 4 ви в Mac або на телефоні відкриваєте сесію `Main Dev` — це окремий Claude-агент з повним доступом до файлової системи Windows. **Решту інфраструктури налаштовуєте через нього**, не через RDP/PowerShell вручну.

Запитайте Claude-на-PC:
1. **«Подивись на `C:\projects\strapi-cloud-template-blog-3a25dbdcd2\infra\` і виконай `05-rag-stack.ps1` для підняття RAG-стека.»**
2. **«Скопіюй `infra\claude-settings.json` у `%USERPROFILE%\.claude\settings.json`, і `infra\hooks\pretool-guard.ps1` у `%USERPROFILE%\.claude\hooks\`. Перезапусти Remote Control щоб застосувати.»**
3. **«Налаштуй GCP service account `claude-operator` (план — Крок 10).»**

Кожен крок Claude робитиме з вашим апрувом у пуш-нотифікаціях.

---

## Перевірка живості

Через RDP або з нової Claude-сесії:
```powershell
# Сервіси
Get-Service SysMain, WSearch, WinDefend, TermService, wuauserv | Format-Table Name,Status,StartType

# Remote Control task
Get-ScheduledTask -TaskName ClaudeRemoteControl | Format-Table TaskName,State
Get-ScheduledTaskInfo -TaskName ClaudeRemoteControl | Format-List LastRunTime,LastTaskResult,NextRunTime

# RAG Postgres
docker ps --filter name=rag-postgres
docker exec rag-postgres psql -U rag -d rag -c "SELECT count(*) FROM chunks;"

# Idle RAM
Get-CimInstance Win32_OperatingSystem | Select-Object @{n='UsedGB';e={[math]::Round(($_.TotalVisibleMemorySize-$_.FreePhysicalMemory)/1MB,2)}}, @{n='TotalGB';e={[math]::Round($_.TotalVisibleMemorySize/1MB,2)}}
```

Очікувано:
- `SysMain`, `WSearch` → `Disabled`
- `WinDefend`, `TermService` (RDP), `wuauserv` → `Running`
- `ClaudeRemoteControl` → `Running`
- `rag-postgres` → `Up X minutes (healthy)`
- `UsedGB` без активної роботи: ~3–4 ГБ.

---

## Якщо щось пішло не так

| Симптом | Дія |
|---|---|
| Скрипт завершився з `[FAIL] TermService is disabled` | Скрипт сам виправив, але переконайтесь у RDP-доступі ще до reboot. |
| `winget` не знайдено | Microsoft Store → встановити «App Installer». |
| `claude login` не відкриває браузер | Скопіюйте URL з консолі вручну і відкрийте у Edge/Chrome. |
| `claude remote-control` крашиться щоразу | `Get-Content $env:USERPROFILE\.claude\remote-control.log -Tail 200` і подивіться помилку. Часто — лімс акаунту або проксі. |
| RDP відвалився після reboot | Wake-on-LAN з роутера. Якщо не допомогло — потрібен фізичний доступ. |
| Docker Desktop не стартує | Перевірте що в BIOS увімкнена віртуалізація, у Windows ввімкнено `Virtual Machine Platform` і `Hyper-V`. |
| Antivirus блокує `pretool-guard.ps1` | Додайте `%USERPROFILE%\.claude\hooks\` у виключення Defender. |

---

## Структура `infra/`

```
infra/
├── .gitignore
├── README.md                     <- цей файл
├── claude-settings.json          <- шаблон для %USERPROFILE%\.claude\settings.json
├── hooks/
│   └── pretool-guard.ps1         <- блокує destructive команди
└── windows/
    ├── 01-optimize-windows.ps1   <- (admin) звільняє idle RAM
    ├── 02-install-tools.ps1      <- (admin) winget інсталяції
    ├── 03-install-claude.ps1     <- (user)  Claude Code CLI + clone repo
    ├── 04-remote-control-task.ps1 <- (admin) Task Scheduler автозапуск
    ├── 05-rag-stack.ps1          <- (user)  Docker compose RAG
    └── rag-stack/
        ├── .env.example
        ├── docker-compose.yml
        └── init.sql
```

Скрипти не модифікують код Strapi-проекту. Це чисто інфраструктурний шар.
