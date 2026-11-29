# Local Jenkins for the PoC (controller runs builds on its built-in node — local demo only).
# Base: Jenkins LTS 2.580.3 (JDK 21). Dependency-Track plugin 7.x needs Jenkins >= 2.555.1 and Java 21.
FROM jenkins/jenkins:2.580.3-lts-jdk21

USER root

# Build agent tooling required by scripts/*.sh: jq, unzip (JAR listing), Node.js 22.18 (tools/ + cyclonedx-npm).
# Java 21 from the base image builds the Java 11 sample (maven.compiler.release=11); Maven comes from ./mvnw.
ARG NODE_VERSION=22.18.0
ARG NODE_SHA256_ARM64=04fca1b9afecf375f26b41d65d52aa1703a621abea5a8948c7d1e351e85edade
ARG NODE_SHA256_X64=c1bfeecf1d7404fa74728f9db72e697decbd8119ccc6f5a294d795756dfcfca7
ARG TARGETARCH
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends jq unzip xz-utils; \
    rm -rf /var/lib/apt/lists/*; \
    case "${TARGETARCH:-arm64}" in \
      arm64) arch=arm64; sha="${NODE_SHA256_ARM64}" ;; \
      amd64) arch=x64;   sha="${NODE_SHA256_X64}" ;; \
      *) echo "unsupported arch ${TARGETARCH}"; exit 1 ;; \
    esac; \
    file="node-v${NODE_VERSION}-linux-${arch}.tar.xz"; \
    curl -fsSLo "/tmp/${file}" "https://nodejs.org/dist/v${NODE_VERSION}/${file}"; \
    echo "${sha}  /tmp/${file}" | sha256sum -c -; \
    tar -xJf "/tmp/${file}" -C /usr/local --strip-components=1 --no-same-owner; \
    rm "/tmp/${file}"; \
    node --version; npm --version; \
    # The repository is bind-mounted read-only and owned by the host user.
    git config --system --add safe.directory '*'

USER jenkins

# Plugins pinned to versions compatible with 2.580.3 (update-center, 2026-11-29). Transitive
# dependencies are resolved by jenkins-plugin-cli at build time.
COPY plugins.txt /usr/share/jenkins/ref/plugins.txt
RUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt

# Outside /var/jenkins_home: that path is a volume, so a file copied there is only seen on first start.
COPY casc.yaml /etc/jenkins/casc.yaml
ENV CASC_JENKINS_CONFIG=/etc/jenkins/casc.yaml
# - runSetupWizard=false: everything is configured by JCasC
# - ALLOW_LOCAL_CHECKOUT: jobs check out the bind-mounted repo via file:///repo (local PoC only)
ENV JAVA_OPTS="-Djenkins.install.runSetupWizard=false -Dhudson.plugins.git.GitSCM.ALLOW_LOCAL_CHECKOUT=true"
