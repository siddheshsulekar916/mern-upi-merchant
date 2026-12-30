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
    local code
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$url" || echo "000")
    if [ "$code" -ge 200 ] && [ "$code" -lt 500 ]; then
        echo "[OK] $name is reachable at $url (HTTP $code)"
        return 0
    else
        echo "[WARN] $name failed health check (HTTP $code)! Attempting auto-heal..."
        docker compose restart "$name"
        sleep 10
        code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$url" || echo "000")
        if [ "$code" -ge 200 ] && [ "$code" -lt 500 ]; then
            echo "[HEALED] $name recovered automatically (HTTP $code)."
            return 0
        else
            echo "[CRITICAL] $name failed even after auto-restart (HTTP $code)!"
            return 1
        fi
    fi
}

check_service "backend" "http://localhost:5000/api/health"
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
        success {
        echo 'Test: sending webhook to n8n on success...'
        sh '''
            curl -s -X POST "https://2909-2401-4900-ac82-e6ff-f1fb-e9c8-f866-b001.ngrok-free.app/webhook/jenkins-approval" \
              -H "Content-Type: application/json" \
              -d '{"project":"mern-upi-merchant","build":"'"${BUILD_NUMBER}"'","status":"NEEDS_APPROVAL","url":"'"${BUILD_URL}"'"}'
        '''
    }
        failure {
            echo 'Pipeline failed! Sending approval request to Gmail via n8n...'
        sh '''
            curl -s -X POST " https://2909-2401-4900-ac82-e6ff-f1fb-e9c8-f866-b001.ngrok-free.app/webhook/jenkins-approval" \
              -H "Content-Type: application/json" \
              -d '{"project":"mern-upi-merchant","build":"'"${BUILD_NUMBER}"'","status":"NEEDS_APPROVAL","url":"'"${BUILD_URL}"'"}'
        '''
        }
    }
}