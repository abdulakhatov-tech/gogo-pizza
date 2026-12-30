# AWS ECS Fargate'ga deploy (build · deploy · log · rollback)

GoGo Pizza (Next.js) ilovasini **AWS ECS Fargate**'da ishga tushirish. Infratuzilma
CloudFormation (IaC): [`infra/aws/ecs.yaml`](../infra/aws/ecs.yaml). Image **ECR**'da.

> O'rganish/demo deploy'i. Production Vercel'da. Cloud resurslar pul turadi —
> ishlatib bo'lgach o'chiring (pastга qarang).

## 0. Nima quriladi

```
Internet → ALB (:80) → ECS Service (Fargate) → Task (Next.js :3000) → logs → CloudWatch
                                   ↑ image: ECR        ↑ secrets: SSM Parameter Store
```

ECS Service'da **deployment circuit breaker + rollback** yoqilgan: yangi deploy
sog'lom bo'lmasa, avtomatik oldingi versiyaga qaytadi.

## 1. Oldindan kerak

- AWS hisob + `aws` CLI (`aws configure` yoki SSO)
- Mavjud VPC + ommaviy subnetlar (default VPC bo'ladi):
  ```bash
  aws ec2 describe-vpcs --query "Vpcs[?IsDefault].VpcId" --output text
  aws ec2 describe-subnets --filters Name=vpc-id,Values=<vpc> --query "Subnets[].SubnetId" --output text
  ```

## 2. Maxfiy qiymatlar (SSM Parameter Store)

```bash
aws ssm put-parameter --name /gogo-pizza/MONGODB_URI   --type SecureString --value 'mongodb+srv://...'
aws ssm put-parameter --name /gogo-pizza/SESSION_SECRET --type SecureString --value '<32+ belgi>'
aws ssm put-parameter --name /gogo-pizza/BOT_TOKEN      --type SecureString --value ''   # ixtiyoriy
aws ssm put-parameter --name /gogo-pizza/ADMIN_PASSWORD --type SecureString --value ''   # ixtiyoriy
```

## 3. Image'ni ECR'ga yuklash

```bash
AWS_REGION=eu-central-1
ACCT=$(aws sts get-caller-identity --query Account --output text)
REPO="$ACCT.dkr.ecr.$AWS_REGION.amazonaws.com/gogo-pizza"

aws ecr create-repository --repository-name gogo-pizza 2>/dev/null || true
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin "$ACCT.dkr.ecr.$AWS_REGION.amazonaws.com"
docker build -t "$REPO:latest" .
docker push "$REPO:latest"
```

## 4. Deploy (CloudFormation)

```bash
aws cloudformation deploy \
  --stack-name gogo-pizza \
  --template-file infra/aws/ecs.yaml \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    ImageUri="$REPO:latest" \
    VpcId=<vpc-id> \
    SubnetIds=<subnet-a>\,<subnet-b>

# Ilova manzili (ALB)
aws cloudformation describe-stacks --stack-name gogo-pizza \
  --query "Stacks[0].Outputs[?OutputKey=='AppUrl'].OutputValue" --output text
```

## 5. CI/CD

GitHub Actions: **Deploy to AWS (ECS Fargate)** (`.github/workflows/deploy-aws.yml`),
qo'lda (`workflow_dispatch`). OIDC orqali rol assume qiladi, ECR'ga push qiladi,
CloudFormation'ni yangilaydi. Kerakli secrets: `AWS_ROLE_ARN`, `AWS_VPC_ID`,
`AWS_SUBNET_IDS`.

## 6. Loglar (CloudWatch)

```bash
aws logs tail /ecs/gogo-pizza --follow
aws logs tail /ecs/gogo-pizza --since 1h --filter-pattern error
```

## 7. Rollback

```bash
# Task definition reviziyalari
aws ecs list-task-definitions --family-prefix gogo-pizza --sort DESC

# Oldingi reviziyaga qaytarish
aws ecs update-service --cluster gogo-pizza-cluster --service gogo-pizza-svc \
  --task-definition gogo-pizza:<oldingi-raqam>
```

Yangi deploy sog'lom bo'lmasa, **circuit breaker** avtomatik rollback qiladi
(template'da yoqilgan).

## 8. Xarajat va tozalash

- Fargate soatiga to'lanadi; demo tugagach o'chiring.
- Byudjet: AWS Budgets.
- **Tozalash:**
  ```bash
  aws cloudformation delete-stack --stack-name gogo-pizza
  aws ecr delete-repository --repository-name gogo-pizza --force
  ```
