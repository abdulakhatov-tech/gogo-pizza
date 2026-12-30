// GoGo Pizza — Azure Container Apps uchun infratuzilma (IaC).
//
// Yaratadigan resurslar:
//   - Log Analytics workspace  (konteyner loglari uchun)
//   - Container Apps "managed environment"
//   - Container App            (Next.js ilova, tashqi ingress :3000)
//
// Deploy:  infra/azure/deploy.sh  (yoki `az deployment group create`).

@description('Resurslar joylashuvi')
param location string = resourceGroup().location

@description('Ilova (va resurslar) nomi uchun prefiks')
param appName string = 'gogo-pizza'

@description('Deploy qilinadigan konteyner image (masalan ghcr.io/owner/gogo-pizza:sha)')
param containerImage string

@description('Konteyner registri serveri')
param registryServer string = 'ghcr.io'

@description('Registriga kirish foydalanuvchisi (GHCR uchun GitHub login)')
param registryUsername string

@description('Registri paroli yoki PAT (read:packages)')
@secure()
param registryPassword string

@description('MongoDB ulanish manzili')
@secure()
param mongoUri string

@description('Admin sessiya siri (>= 32 belgi)')
@secure()
param sessionSecret string

@description('Telegram bot tokeni (ixtiyoriy)')
@secure()
param botToken string = ''

@description('Admin paroli (ixtiyoriy)')
@secure()
param adminPassword string = ''

var logName = '${appName}-logs'
var envName = '${appName}-env'

// ---------- Log Analytics (loglar) ----------
resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: logName
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

// ---------- Container Apps environment ----------
resource env 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: envName
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

// ---------- Container App ----------
resource app 'Microsoft.App/containerApps@2024-03-01' = {
  name: appName
  location: location
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      // Bitta faol revizia; eski reviziyalarga rollback mumkin (hujjatга qarang).
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 3000
        transport: 'auto'
        allowInsecure: false
      }
      registries: [
        {
          server: registryServer
          username: registryUsername
          passwordSecretRef: 'registry-password'
        }
      ]
      secrets: [
        { name: 'registry-password', value: registryPassword }
        { name: 'mongo-uri', value: mongoUri }
        { name: 'session-secret', value: sessionSecret }
        { name: 'bot-token', value: botToken }
        { name: 'admin-password', value: adminPassword }
      ]
    }
    template: {
      containers: [
        {
          name: appName
          image: containerImage
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: [
            { name: 'NODE_ENV', value: 'production' }
            { name: 'PORT', value: '3000' }
            { name: 'MONGODB_URI', secretRef: 'mongo-uri' }
            { name: 'SESSION_SECRET', secretRef: 'session-secret' }
            { name: 'BOT_TOKEN', secretRef: 'bot-token' }
            { name: 'ADMIN_PASSWORD', secretRef: 'admin-password' }
          ]
          probes: [
            {
              type: 'Liveness'
              httpGet: { path: '/api/menu', port: 3000 }
              initialDelaySeconds: 15
              periodSeconds: 30
            }
          ]
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 2
        rules: [
          {
            name: 'http-scale'
            http: { metadata: { concurrentRequests: '50' } }
          }
        ]
      }
    }
  }
}

@description('Ilovaning ommaviy manzili')
output appUrl string = 'https://${app.properties.configuration.ingress.fqdn}'
@description('Log Analytics workspace nomi')
output logWorkspace string = logs.name
