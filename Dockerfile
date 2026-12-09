# =============================================================================
# CarePulse Engine API — multi-stage .NET 8 container build
# =============================================================================

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY CarePulse.sln ./
COPY global.json ./
COPY src/CarePulse.Api/CarePulse.Api.csproj src/CarePulse.Api/
COPY tests/CarePulse.Api.Tests/CarePulse.Api.Tests.csproj tests/CarePulse.Api.Tests/

RUN dotnet restore CarePulse.sln

COPY src/CarePulse.Api/ src/CarePulse.Api/
COPY tests/CarePulse.Api.Tests/ tests/CarePulse.Api.Tests/

# Run unit tests before publishing the API image
RUN dotnet test tests/CarePulse.Api.Tests/CarePulse.Api.Tests.csproj \
    -c Release \
    --verbosity minimal \
    --filter "Category!=Integration"

RUN dotnet publish src/CarePulse.Api/CarePulse.Api.csproj \
    -c Release \
    -o /app/publish \
    --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_EnableDiagnostics=0

# Non-root user for container hardening
RUN mkdir -p /app/patient-files \
    && adduser --disabled-password --gecos "" carepulse \
    && chown -R carepulse:carepulse /app
USER carepulse

COPY --from=build /app/publish .

EXPOSE 8080

ENTRYPOINT ["dotnet", "CarePulse.Api.dll"]
