pipeline {
    agent any

    environment {
        COMPOSE_PROJECT_NAME = 'mern-upi-merchant'
        HEALTH_URL = 'http://localhost:5000/health'
    }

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
                    sh 'npm ci && npm run build'
                }
            }
        }

        stage('SonarQube Analysis') {
            steps {
                withSonarQubeEnv('SonarQube') {
                    sh 'sonar-scanner'
                }
            }
        }

        stage('Docker Build & Deploy') {
            steps {
                sh 'docker compose up -d --build'
            }
        }

        stage('Self-Healing Health Check') {
            steps {
                sh '''
                    for i in $(seq 1 10); do
                        if curl -sf ${HEALTH_URL} | grep -q "healthy"; then
                            echo "Backend is healthy!"
                            exit 0
                        fi
                        echo "Waiting for backend... ($i/10)"
                        sleep 3
                    done
                    echo "Health check failed!"
                    exit 1
                '''
            }
        }
    }

    post {
        failure {
            echo 'Pipeline failed! Checking container logs...'
            sh 'docker compose logs --tail=50'
        }
        success {
            echo 'Deployment succeeded and health check passed.'
        }
    }
}