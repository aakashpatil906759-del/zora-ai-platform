# Workspace schema rollout

Apply only migrations missing from the target project, in ascending order. Zora does not run migrations automatically. The following map describes the application features that depend on the migration definitions.

| Migration | Application dependency |
| --- | --- |
| 0024 | Application qualification evidence and sharing consent |
| 0025 | Qualified talent search and discovery consent history |
| 0026 | Official Full Stack work-sample start and submission |
| 0027 | In-app notifications and application withdrawal and reapplication |
| 0028 | Additional technology role work-sample definitions and submission |
| 0029 | Candidate-controlled introductions and introduction notification types |
| 0030 | Interview rescheduling, event history and the rescheduled notification type |
| 0031 | Per-job `interview_settings` with a six-turn default |

The notification API returns a setup message when the notification table is missing. The interview flow uses the six-turn default when the settings column is absent. Job settings cannot be saved until 0031 is available.

The offline migration contract tests check selected definitions and names. They do not execute SQL or establish that a deployed project has the migrations. A database permission error needs separate investigation by the project owner. Do not change database permissions to work around a missing migration.
