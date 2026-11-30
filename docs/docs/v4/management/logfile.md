# Log File

The Steeltoe Log File endpoint returns the contents of the log file that your application writes, so you can read it without access to the machine or container the application runs on.
It works with any logging provider that writes to a file, such as Serilog, NLog, or log4net.
[Spring Boot Admin](./springbootadmin.md) uses this endpoint for its **Logfile** view, which can also follow the log file while new entries are written.

> [!NOTE]
> This endpoint is the Steeltoe counterpart of the [Spring Boot logfile endpoint](https://docs.spring.io/spring-boot/api/rest/actuator/logfile.html).

## Configure Settings

The following table describes the configuration settings that you can apply to the endpoint.
Each key must be prefixed with `Management:Endpoints:LogFile:`.

| Key | Description | Default |
| --- | --- | --- |
| `Enabled` | Whether the endpoint is enabled | `true` when `FilePath` is set, otherwise `false` |
| `ID` | The unique ID of the endpoint | `logfile` |
| `Path` | The relative path at which the endpoint is exposed | same as `ID` |
| `RequiredPermissions` | Permissions required to access the endpoint when running on Cloud Foundry | `Restricted` |
| `AllowedVerbs` | An array of HTTP verbs at which the endpoint is exposed | `GET` |
| `FilePath` | The path to the log file. The file name can contain the wildcards `*` and `?` | |

Like in Spring Boot, the endpoint is turned off until a log file is configured.
When `Enabled` is set to `true` without a `FilePath`, the endpoint returns 404 and logs a warning.

For example:

```json
{
  "Management": {
    "Endpoints": {
      "LogFile": {
        "FilePath": "/var/log/myapp/app.log"
      }
    }
  }
}
```

### Relative Paths

Using an absolute path is recommended.
A relative path is resolved from the base directory of the application (`AppContext.BaseDirectory`), not from the current directory, because the current directory depends on how the application was started.
This matches how NLog and log4net resolve relative paths.

Serilog and Spring Boot resolve a relative path from the current directory instead.
When you run the application from an IDE or with `dotnet run`, the current directory is the project directory, while the base directory is the build output directory, such as `bin/Debug/net10.0`.
In that case, the same relative path in the Serilog configuration and in `FilePath` points to two different files, and the endpoint returns 404.

### Rolling Log Files

Some logging providers don't keep a fixed name for the file they are currently writing to.
For example, the Serilog file sink with `rollOnFileSizeLimit` writes to `app.log` until it reaches the size limit, and then continues in `app_001.log`, `app_002.log`, and so on.
When `rollingInterval` is set, the date is part of the file name as well, such as `app20261130.log`.

When `FilePath` is set to `app.log`, the endpoint can't follow these files: it keeps returning the first file after it stops growing, or returns 404 when the date is part of the file name.
To always return the file that is currently being written to, use a wildcard in the file name.
When multiple files match, the endpoint returns the one with the most recent last modified time.
Wildcards are only supported in the file name, not in the directory.

The following example configures the Serilog file sink and the endpoint:

```json
{
  "Serilog": {
    "WriteTo": [
      {
        "Name": "File",
        "Args": {
          "path": "/var/log/myapp/app.log",
          "rollingInterval": "Day",
          "fileSizeLimitBytes": 10485760,
          "rollOnFileSizeLimit": true
        }
      }
    ]
  },
  "Management": {
    "Endpoints": {
      "LogFile": {
        "FilePath": "/var/log/myapp/app*.log"
      }
    }
  }
}
```

Likewise, when log4net is configured with `StaticLogFileName` set to `false`, it appends the date to the file name, such as `app.log.2026-11-30`, so use `app.log.*` as the file name.

> [!WARNING]
> A wildcard can match files that aren't log files. For example, `app*` also matches `appsettings.Production.json` in the application directory.
> Write log files to a dedicated directory, or use a pattern with a specific prefix and extension, such as `logs/app*.log`.

When `FilePath` contains a wildcard in its directory or doesn't end with a file name, the application fails to start.

## Enable HTTP Access

The URL path to the endpoint is computed by combining the global `Management:Endpoints:Path` setting with the `Path` setting described in the preceding section.
The default path is `/actuator/logfile`.

See the [Exposing Endpoints](./using-endpoints.md#exposing-endpoints) and [HTTP Access](./using-endpoints.md#http-access) sections for the steps required to enable HTTP access to endpoints in an ASP.NET Core application.

To add the actuator to the service container and map its route, use the `AddLogFileActuator` extension method.

Add the following code to `Program.cs` to use the actuator endpoint:

```csharp
using Steeltoe.Management.Endpoint.Actuators.LogFile;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddLogFileActuator();
```

> [!TIP]
> It is recommended that you use `AddAllActuators()` instead of adding individual actuators;
> this enables individually turning them on/off at runtime via configuration.

## Sample Output

This endpoint returns the contents of the log file as `text/plain`.
The response doesn't specify a character set, because the encoding depends on the configuration of the logging provider.

The log file is opened in a way that allows the logging provider to keep writing to it, roll it over, or delete it while it is being read.
Entries that are written while the file is being sent are not included in the response.

To get only part of the log file, send a single [byte range](https://www.rfc-editor.org/rfc/rfc9110.html#name-range-requests) in the `Range` header.
For example, the following request returns the last 1000 bytes of the log file:

```shell
curl -H "Range: bytes=-1000" http://localhost:5000/actuator/logfile
```

The following table describes the status codes that the endpoint returns:

| Status code | Description |
| --- | --- |
| 200 (OK) | The response contains the entire log file |
| 206 (Partial Content) | The response contains the requested byte range, which is described by the `Content-Range` header |
| 403 (Forbidden) | The log file exists, but it can't be read, for example because access is denied |
| 404 (Not Found) | No log file is configured, the log file doesn't exist (yet), or no file matches the wildcard |
| 416 (Range Not Satisfiable) | The requested byte range is outside of the log file, or multiple ranges were requested. The `Content-Range` header contains the length of the log file |
