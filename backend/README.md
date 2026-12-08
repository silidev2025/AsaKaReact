# YourRoute backend (Spring Boot)

The server for the parts of YourRoute that have to reach other devices or the YourRoute team:

- **profiles**: a student's name, program and year, opened on any device with a short code like `K7Q2-M9XD`
- **favorites** and **schedule**: the lists saved under a profile
- **reports**: wrong info and missing rooms, sent to the team

Everything else (the map, rooms, buildings, room schedules) is in the React app and works without this server. If the server is down, favorites and schedules stay on the device and are sent later, and reports wait until it's back.

## Running it

Needs **JDK 21**. Nothing else has to be installed: `mvnw` downloads Maven the first time, and the database (H2) is saved in files under `backend/data/`. If `java -version` doesn't show 21, point `JAVA_HOME` at a JDK 21 folder first, for example in PowerShell: `$env:JAVA_HOME = "C:\path\to\jdk-21"`.

```sh
cd backend
./mvnw spring-boot:run      # on Windows (PowerShell or Command Prompt): .\mvnw.cmd spring-boot:run
```

It starts at `http://localhost:8080`. Check it with `http://localhost:8080/api/health`.

With the server running, start the React app as usual (`npm run dev` in the main folder). Vite forwards every `/api/...` request to port 8080 (see `VITE_API_PROXY_TARGET` in `.env`), so the app and the server work together without any CORS setup.

Run the tests (they use their own empty in-memory database):

```sh
./mvnw test
```

### Looking at the data

Open `http://localhost:8080/h2-console` and connect with JDBC URL `jdbc:h2:file:./data/yourroute`, user `sa`, no password.

To start over with an empty database, stop the server and delete the `backend/data/` folder. Do the same after changing an entity class in a way the tables can't follow by themselves (renaming a field, or changing its type).

### Using MySQL instead of H2

Create the database first (`CREATE DATABASE yourroute;`), then run with the `mysql` profile:

```sh
./mvnw spring-boot:run -Dspring-boot.run.profiles=mysql
```

The address, user and password are in `src/main/resources/application-mysql.properties`. They can also be set as the environment variables `MYSQL_URL`, `MYSQL_USER` and `MYSQL_PASSWORD`. The tables are created on the first start.

## How the code is laid out

One package per feature, the same way the React app has one folder per feature:

| Package | What it does | Used by (React feature) |
| --- | --- | --- |
| `profile` | Profiles and their codes | SetUpProfile, Settings |
| `favorite` | A profile's favorites | Favorites |
| `schedule` | A profile's imported classes | ImportSchedule, ImportResult |
| `report` | Reports and their review by the team | FlagWrongInfo, ReportMissingRoom, SavedReports |
| `health` | "Is the server up?" | Settings |
| `common` | Error answers, the admin key check, CORS | all of them |

`profile`, `favorite`, `schedule` and `report` all have the same parts:

| Part | Job | Example |
| --- | --- | --- |
| Controller | The URLs. Reads the request and calls the service. | `ProfileController` |
| Service | The rules, like "at most 200 favorites". Calls the repository. | `ProfileService` |
| Repository | Reads and writes one table. Spring writes the SQL from the method names. | `ProfileRepository` |
| Entity | One row of the table. Each field is a column. | `Profile` |
| Dtos | The JSON that comes in (requests, with their checks) and goes out (responses). | `ProfileDtos` |

A request goes **Controller → Service → Repository → database**, and the answer comes back the same way. `@Valid` checks the incoming JSON against the annotations on the request record (`@NotBlank`, `@Size`, `@Pattern`) before the controller method runs. `ApiExceptionHandler` turns every error into a small JSON answer the app can show:

```json
{ "error": "Some fields need fixing.", "fields": { "name": "Please enter your name." } }
```

## The API

| Method and path | What it does |
| --- | --- |
| `GET /api/health` | `{"status":"UP"}` when the server is running |
| `POST /api/profiles` | Creates a profile. The answer has its new `code`. |
| `GET /api/profiles/{code}` | Reads a profile. The code can be typed in any form: `k7q2 m9xd` works, and so do O for 0 and I or L for 1. |
| `PUT /api/profiles/{code}` | Changes the name, student ID, program or year level |
| `DELETE /api/profiles/{code}` | Deletes the profile with its favorites and schedule. Its reports stay, without the reporter's name. |
| `GET /api/profiles/{code}/favorites` | The saved favorites, in order |
| `PUT /api/profiles/{code}/favorites` | Replaces the whole list: `{"items":[{"category":"room","value":"GLE 201"}]}` |
| `GET /api/profiles/{code}/schedule` | The saved classes, in order |
| `PUT /api/profiles/{code}/schedule` | Replaces the whole schedule: `{"classes":[{"courseCode":"CSIT340", ...}]}` |
| `POST /api/reports` | Sends a report. Sending the same `clientId` again gives back the saved report instead of a copy. |
| `GET /api/reports?clientIds=a,b,c` | The reports with these client ids (at most 100), so the app can show their status |
| `GET /api/admin/reports?status=pending` | **Admin.** Every report, newest first. `status` is optional. |
| `PATCH /api/admin/reports/{id}` | **Admin.** Moves a report along: `{"status":"fixed","reviewerNote":"Added, thanks!"}` |

Why the app sends whole lists instead of single changes: the app keeps its own copy and works offline, so the last list sent is always the newest one, and the server never has to merge two versions.

### Admin endpoints

The two admin endpoints need the `X-Admin-Key` header. Its value is `yourroute.admin-key` in `application.properties` (`dev-admin-key` for development):

```sh
curl -H "X-Admin-Key: dev-admin-key" http://localhost:8080/api/admin/reports

curl -X PATCH -H "X-Admin-Key: dev-admin-key" -H "Content-Type: application/json" \
     -d '{"status":"fixed","reviewerNote":"Added, thanks!"}' \
     http://localhost:8080/api/admin/reports/1
```

A report's status is `pending` (new), `reviewing`, `fixed` or `rejected`. The student sees it, with the note, in the app's Saved reports window.

**Before putting the server online, set your own key** with the environment variable `YOURROUTE_ADMIN_KEY=something-long-and-random`. An empty key switches the admin endpoints off.

## Settings

All in `src/main/resources/application.properties`, and each one can also be set from the environment (`yourroute.admin-key` becomes `YOURROUTE_ADMIN_KEY`):

| Setting | What it is |
| --- | --- |
| `server.port` | The port (8080) |
| `spring.datasource.url` | Where the H2 database files go |
| `yourroute.cors.allowed-origins` | Sites allowed to call the API from a browser, comma separated. Only needed when the React app is hosted on a different site than the API. |
| `yourroute.admin-key` | The key for the admin endpoints |

The list limits are constants in the code, beside the rule that uses them: `MAX_FAVORITES` in `FavoriteService`, `MAX_CLASSES` in `ScheduleService`, and `MAX_LOOKUP` in `ReportService`. The React app has the same limits in `src/config/lists.ts`; keep the two in step.

## Security notes

- There are no passwords. A profile code works like one: anyone who has it can open that profile. Codes are 8 random characters (about a trillion possibilities), so guessing one isn't practical.
- A student can only look up reports by their client ids, which are random and kept on their own device. Only the admin endpoints list every report.
- Deleting a profile removes the student's name and code from the reports they sent.
