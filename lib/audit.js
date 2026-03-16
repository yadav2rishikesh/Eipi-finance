import { getCollection } from './db';

export async function writeAuditLog(tableName, recordId, action, changedBy, oldData, newData, ipAddress = null, userAgent = null) {
  const auditLog = await getCollection('audit_log');
  
  const entry = {
    table_name: tableName,
    record_id: recordId,
    action,
    changed_by: changedBy,
    changed_at: new Date(),
    old_data: oldData,
    new_data: newData,
    ip_address: ipAddress,
    user_agent: userAgent
  };
  
  await auditLog.insertOne(entry);
  return entry;
}
