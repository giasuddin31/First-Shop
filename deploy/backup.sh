#!/bin/sh
# দৈনিক ব্যাকআপ: ./backups ফোল্ডারে জমা হয়
set -e
STAMP=$(date +%Y-%m-%d_%H%M)
pg_dump -h db -U shop -d shop -Fc -f /backups/db_$STAMP.dump
tar -czf /backups/uploads_$STAMP.tar.gz -C /uploads .
find /backups -type f -mtime +14 -delete
echo "backup ok $STAMP"
