pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install & Verify Dependencies') {
            steps {
                dir('backend') {
                    sh 'npm ci'
                }
                dir('frontend') {
                    sh 'npm ci'
                    sh 'npm run build'
                }
            }
        }

        stage('SonarQube Analysis') {
            steps {
                withSonarQubeEnv('SonarQube') {
                    sh 'sonar-scanner -Dsonar.ws.timeout=300'
                }
            }
        }

        stage('Docker Build & Deploy') {
            steps {
                withCredentials([file(credentialsId: 'mern-upi-backend-env', variable: 'BACKEND_ENV')]) {
                    sh '''
                        docker image prune -f
                        cp "$BACKEND_ENV" backend/.env
                        docker compose up -d --build
                    '''
                }
            }
        }

        stage('Self-Healing Health Check') {
            steps {
                sh '''
                    set +e
                    echo "Waiting 10s for containers to initialize..."
                    sleep 10

                    check_service() {
                        local name=$1
                        local url=$2
                        if curl -sf --max-time 5 "$url" > /dev/null; then
                            echo "[OK] $name is healthy at $url"
                            return 0
                        else
                            echo "[WARN] $name failed health check! Attempting auto-heal..."
                            docker compose restart "$name"
                            sleep 10
                            if curl -sf --max-time 5 "$url" > /dev/null; then
                                echo "[HEALED] $name recovered automatically after restart."
                                return 0
                            else
                                echo "[CRITICAL] $name failed even after auto-restart!"
                                return 1
                            fi
                        fi
                    }

                    check_service "backend" "http://localhost:5000/api/health" || check_service "backend" "http://localhost:5000/"
                    BACKEND_STATUS=$?

                    check_service "frontend" "http://localhost:3000/"
                    FRONTEND_STATUS=$?

                    if [ $BACKEND_STATUS -ne 0 ] || [ $FRONTEND_STATUS -ne 0 ]; then
                        echo "Self-healing failed for one or more services. Manual approval/intervention needed."
                        exit 1
                    fi
                '''
            }
        }
    }

    post {
        failure {
            echo 'Pipeline failed! Checking container logs...'
            sh 'docker compose logs --tail=50'
        }
    }
}