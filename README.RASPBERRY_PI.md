# Raspberry Pi Kurulum Rehberi

Bu uygulama Raspberry Pi üzerinde çalıştırılabilir ve Raspberry Pi'ye bağlı kameradan fotoğraf çekebilir.

## Gereksinimler

- Raspberry Pi (herhangi bir model)
- USB veya CSI kamera
- Docker ve Docker Compose (Docker yöntemi için gerekli)
- Java 17 (Native yöntem için gerekli)

## Kamera Özelliği

Uygulama artık web tarayıcısı üzerinden kamera erişimi sağlar:

1. **"Kamerayı Aç"** butonuna tıklayın
2. Tarayıcı kamera erişim izni isteyecektir - **İzin Ver** seçeneğini seçin
3. Kamera görüntüsü ekranda görünecektir
4. **"Fotoğraf Çek"** butonuna tıklayarak fotoğraf çekin
5. Çekilen fotoğraf otomatik olarak edge detection için kullanılacaktır

## Kurulum Seçenekleri

### Seçenek 1: Docker ile (Önerilen)

#### Docker ve Docker Compose Kurulumu

Eğer Docker ve Docker Compose kurulu değilse, önce bunları kurmanız gerekir:

```bash
# Raspberry Pi OS'de Docker kurulumu
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Docker Compose kurulumu (Docker Compose V2 - Docker ile birlikte gelir)
# Eğer eski versiyon gerekiyorsa:
sudo apt update
sudo apt install docker-compose-plugin

# Docker'ı kullanıcıya ekle (sudo olmadan çalıştırmak için)
sudo usermod -aG docker $USER
# Çıkış yapıp tekrar giriş yapın veya:
newgrp docker

# Kurulumu kontrol edin
docker --version
docker compose version
```

#### Uygulamayı Çalıştırma

```bash
# Raspberry Pi'ye bağlan
ssh pi@raspberrypi

# Projeyi klonla veya kopyala
cd /home/pi
git clone <repo-url> EdgeDetection01
cd EdgeDetection01

# Docker Compose ile başlat
docker compose up -d --build

# Veya eski docker-compose komutu ile:
# docker-compose up -d --build
```

**Not:** 
- Raspberry Pi ARM mimarisi için Docker image'ları otomatik olarak build edilecektir
- İlk build biraz uzun sürebilir (5-10 dakika)
- Uygulama `http://localhost` adresinde çalışacaktır

### Seçenek 2: Native Java ile

```bash
# Java 17 kurulumu
sudo apt update
sudo apt install openjdk-17-jdk

# Maven kurulumu (eğer yoksa)
sudo apt install maven

# Backend'i çalıştır
cd /path/to/EdgeDetection01
./mvnw spring-boot:run

# Başka bir terminalde frontend'i çalıştır
cd frontend
npm install
npm run dev
```

## CORS Ayarları

Backend CORS ayarları tüm origin'lere izin verecek şekilde yapılandırılmıştır. Eğer sadece belirli IP adreslerinden erişim istiyorsanız, `EdgeController.java` dosyasındaki `@CrossOrigin` annotation'ını güncelleyin:

```java
@CrossOrigin(origins = {"http://raspberrypi.local", "http://192.168.1.XXX", "http://localhost:5173"}, allowCredentials = "false")
```

## Kamera İzinleri

Tarayıcıda kamera erişimi için HTTPS veya localhost gerekir. Raspberry Pi'de çalıştırırken:

- **Localhost:** `http://localhost` veya `http://127.0.0.1` - Kamera çalışır
- **Yerel ağ:** `http://raspberrypi.local` veya `http://192.168.1.XXX` - Modern tarayıcılar kamera erişimine izin vermeyebilir (HTTPS gerekebilir)

### HTTPS Kurulumu (İsteğe bağlı)

Kamera erişimi için HTTPS gerekirse:

1. Nginx reverse proxy kurun
2. Let's Encrypt ile SSL sertifikası alın
3. Nginx konfigürasyonunu güncelleyin

## Sorun Giderme

### Kamera açılmıyor

1. Tarayıcı konsolunu kontrol edin (F12)
2. Kamera izinlerini kontrol edin: `chrome://settings/content/camera`
3. Kamera bağlantısını kontrol edin: `lsusb` veya `v4l2-ctl --list-devices`

### Docker build hatası

Raspberry Pi ARM mimarisi için:

```bash
# Buildx plugin'i etkinleştir (eğer yoksa)
docker buildx create --use

# ARM64 için (Raspberry Pi 4, 5)
docker buildx build --platform linux/arm64 -t edgedetection01-backend -f Dockerfile.backend .

# ARMv7 için (Raspberry Pi 3 ve öncesi)
docker buildx build --platform linux/arm/v7 -t edgedetection01-backend -f Dockerfile.backend .
```

### Docker Compose komutları

```bash
# Uygulamayı başlat
docker compose up -d

# Uygulamayı durdur
docker compose down

# Logları görüntüle
docker compose logs -f

# Container'ları yeniden başlat
docker compose restart

# Image'ları yeniden build et
docker compose up -d --build
```

### Port çakışması

Eğer 8080 portu kullanılıyorsa, `docker-compose.yml` dosyasındaki port mapping'i değiştirin:

```yaml
ports:
  - "8082:8080"  # 8082 yerine istediğiniz portu kullanın
```

## Performans Notları

- Raspberry Pi Zero'da işlem biraz yavaş olabilir
- Raspberry Pi 4 ve üzeri önerilir
- Kamera çözünürlüğünü düşürerek performansı artırabilirsiniz

