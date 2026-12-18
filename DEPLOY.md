# Mandal Pipeline: chalane ki guide

## 1. Apne computer par test

1. XAMPP Control Panel kholo, **MySQL** ke saamne **Start** dabao.
2. `start-local.bat` par double-click karo. Browser me `http://localhost:3000` khulega.
3. **MySQL Setup** form me (XAMPP ke liye): host `127.0.0.1`, port `3306`, user `root`, password khaali,
   database `mandal_pipeline`. Database aur tables apne aap ban jate hain.
4. Ek password banao. Yahi delete aur Settings ke liye lagega. Staff login nahi hai.
5. Live test: do alag browsers (Chrome + Edge) me kholo. Ek me add karo, doosre me turant dikhega.

Office ke doosre computer/phone se test: `http://<is-computer-ka-IP>:3000` (Windows Firewall me Allow karo).

## 2. VPS par (Docker + Traefik)

Pehle purane database ka backup lo. Naya version purane `mandal_contacts` table ko hi use karta hai aur
usme naye columns jodta hai:

```bash
docker exec <mysql-container> sh -c 'exec mysqldump -uapp -p"PASSWORD" app' > backup.sql
```

Poora folder (bina `node_modules`, `dist`, `data`) VPS par daalo, phir:

```bash
cd /opt/mandal-pipeline
docker compose up -d --build
docker compose logs -f mandal-pipeline
```

`https://pipeline.artificialanant.cloud` kholo aur **turant** MySQL Setup aur password poora karo. Setup
hone tak jo bhi pehle link khole wo setup kar sakta hai.

Setup form me host kya likhein:

| MySQL kahan hai | Host |
| --- | --- |
| Docker container, isi `proxy` network me | container ka naam, jaise `mysql` |
| Seedhe VPS par | `host.docker.internal` |

Form ki jagah `.env` me `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` bhi likh sakte ho (`.env.example` dekho).
Settings screen se save ki hui details `.env` se upar maani jati hain.

**Zaroori:** purane `docker-compose.yml` aur code me MySQL ka password khula likha tha. Ye code GitHub par
gaya ho to MySQL user ka password badal do.

### Domain private rakhna

Login nahi hai, isliye jiske paas link hai wo candidates ke naam aur phone dekh aur edit kar sakta hai.
`docker-compose.yml` me 2 line comment me hain jo app ko sirf office ke IP se kholti hain.

### Purane browsers ka data

Purana version edit/delete sirf browser me rakhta tha. Jis browser me purana data hai usme naya version
kholte hi ek patti aayegi: **Database me bhejo** dabao. Ye usi domain par dikhegi jahan purana app chalta tha.

## 3. Staff dashboard: staff.artificialanant.cloud

Alag app ya database nahi hai: wahi container dono domain chalata hai.

1. **DNS:** `artificialanant.cloud` me naya `A` record: naam `staff`, value = VPS ka IP (wahi jo `pipeline` ka hai).
2. **Code update:** nayi files VPS ke **usi purane folder** me daalo. Doosre folder se chalane par MySQL setup
   dobara poochega. VPS ki `.env` file ko mat badlo.
3. `docker-compose.yml` me khud kuchh badla ho to apni file rakho aur sirf ye line badlo:
   ```yaml
   - "traefik.http.routers.mandal-pipeline.rule=Host(`pipeline.artificialanant.cloud`) || Host(`staff.artificialanant.cloud`)"
   ```
4. `docker compose up -d --build`

Computer par test: `http://localhost:3000/staff`

- **PIN:** main pipeline > Settings > **Staff Dashboard PIN** me har staff ka 4 se 6 number ka PIN banao aur use batao.
  Bina PIN ke us staff ka dashboard nahi khulta. Update lagate hi pehle sabke PIN banao.
- Staff apna naam chun kar PIN daalta hai. Us phone par 30 din tak dobara nahi poochta.
- PIN bhool gaya ya staff chhod gaya: wahin se PIN badlo ya hatao. Uski khuli screen turant logout ho jati hai.
- 5 baar galat PIN par us naam ka lock: 1 minute, phir 5, 15 aur 60 minute.
- PIN sirf staff dashboard ke liye hai. Main pipeline (`pipeline.`) par koi login nahi hai, uska link staff ko mat do
  ya use office ke IP tak rakho.
- `staff.` domain par delete, settings, import aur MySQL setup server se hi band hain.
- Office IP wali 2 line dono domain par lagti hain, yaani staff domain bhi sirf office se khulega.
- Edit, document, follow-up aur archive ki history is version ke lagne ke baad se banti hai. Handover ki purani
  history pehle se card me hai, wo bhi dikhegi.

## 4. Roz ka kaam

- Backup: Dhyan & Reports > **Backup Export**. Wapas laana: **Restore JSON** (koi record mitata nahi).
- Password bhool gaye:
  - Computer: `npm run reset-password -- NayaPassword`
  - VPS: `docker compose exec mandal-pipeline node server/reset-password.mjs NayaPassword`
- Health check: `curl https://pipeline.artificialanant.cloud/health`

## 5. Bahar se contact bhejna (API)

```bash
curl -X POST "https://pipeline.artificialanant.cloud/api/contacts" \
  -H "Content-Type: application/json" \
  -d '{"name":"Raju Patel","number":"9876543210","kisneBheja":"Neeraj Kumar","kiskoHandoverKiya":"Artificial Anant","trade":"Welder"}'
```

Naya contact: status `201`. Wahi number pehle se ho: status `200`, `"duplicate": true`, aur card ka stage waisa hi rehta hai.

## 6. Developer ke liye

```bash
npm run dev            # live reload ke saath
npm test               # screen tests
TEST_DB_HOST=127.0.0.1 TEST_DB_USER=root TEST_DB_PASSWORD= npm run test:server   # asli MySQL tests
```
