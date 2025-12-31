# Docker Deployment Guide

Bu proje Docker ile containerize edilmiştir. Backend (Spring Boot) ve Frontend (React) servislerini birlikte çalıştırmak için docker-compose kullanın.

## Hızlı Başlangıç

### Tüm uygulamayı çalıştırma (Backend + Frontend)

```bash
docker-compose up --build
```

Uygulama şu adreslerde çalışacak:
- **Frontend**: http://localhost
- **Backend API**: http://localhost/api (frontend üzerinden proxy)

### Sadece Backend'i çalıştırma

```bash
docker build -f Dockerfile.backend -t edge-detection-backend .
docker run -p 8080:8080 edge-detection-backend
```

### Sadece Frontend'i çalıştırma (build edilmiş backend gerekli)

```bash
docker build -f Dockerfile.frontend -t edge-detection-frontend .
docker run -p 80:80 --network edge-detection-network edge-detection-frontend
```

## Docker Compose Komutları

```bash
# Servisleri başlat
docker-compose up

# Arka planda çalıştır
docker-compose up -d

# Logları görüntüle
docker-compose logs -f

# Servisleri durdur
docker-compose down

# Servisleri durdur ve volume'ları temizle
docker-compose down -v

# Yeniden build et ve başlat
docker-compose up --build
```

## Yapı

- **Backend**: Spring Boot uygulaması (port 8080)
- **Frontend**: React uygulaması (nginx ile serve edilir, port 80)
- **Nginx Proxy**: Frontend'den `/api/*` istekleri backend'e yönlendirilir

## Notlar

- Backend container'ı `backend` hostname'i ile erişilebilir (docker network içinde)
- Frontend production build'i kullanır (Vite build)
- HED model dosyaları JAR içinde resources olarak bulunur
- OpenCV native libraries JavaCPP preset ile birlikte gelir

