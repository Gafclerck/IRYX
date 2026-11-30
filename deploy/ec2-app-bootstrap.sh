#!/usr/bin/env bash
# Bootstrap unique d'une instance Ubuntu 24.04 LTS (m7i-flex.large) pour IRYX (Partie 1).
# Usage : sudo bash ec2-app-bootstrap.sh
set -euo pipefail

if [ "${EUID}" -ne 0 ]; then
  echo "ERREUR : exécutez ce script avec sudo." >&2
  exit 1
fi

DEPLOY_USER="${SUDO_USER:-ubuntu}"
DEPLOY_DIR="/opt/iryx"

echo "[1/5] Mise à jour du système et installation des prérequis..."
apt-get update -y
apt-get install -y --no-install-recommends \
  ca-certificates \
  curl \
  fail2ban \
  gnupg \
  lsb-release \
  ufw

echo "[2/5] Installation de Docker Engine & Docker Compose plugin..."
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  ARCH="$(dpkg --print-architecture)"
  CODENAME="$(. /etc/os-release && echo "$VERSION_CODENAME")"
  echo "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

systemctl enable --now docker
usermod -aG docker "${DEPLOY_USER}"

echo "[3/5] Configuration du Swap 4 Go (filet de sécurité Volatility 3)..."
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  if ! grep -q '^/swapfile ' /etc/fstab; then
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
fi

echo "[4/5] Durcissement SSH (clé uniquement), Fail2Ban et pare-feu UFW..."
cat >/etc/ssh/sshd_config.d/99-iryx-hardening.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
systemctl reload ssh || systemctl reload sshd || true
systemctl enable --now fail2ban

ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "[5/5] Préparation du répertoire de déploiement ${DEPLOY_DIR}..."
mkdir -p "${DEPLOY_DIR}/backups"
chown -R "${DEPLOY_USER}:${DEPLOY_USER}" "${DEPLOY_DIR}"

echo "Bootstrap terminé."
echo "Prochaine étape : créez ${DEPLOY_DIR}/.env à partir de deploy/.env.prod.example,"
echo "puis configurez EC2_HOST, EC2_USER et EC2_SSH_KEY dans GitHub Secrets."
