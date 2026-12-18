#!/bin/sh
# দৈনিক ব্যাকআপ: ./backups ফোল্ডারে জমা হয়
set -e
STAMP=$(date +%Y-%m-%d_%H%M)
mariadb-dump -h db -u shop --single-transaction --default-character-set=utf8mb4 shop | gzip > /backups/db_$STAMP.sql.gz
tar -czf /backups/uploads_$STAMP.tar.gz -C /uploads .
find /backups -type f -mtime +14 -delete
echo "backup ok $STAMP"
