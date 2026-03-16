import { getCollection } from './db';
import { v4 as uuidv4 } from 'uuid';

export async function createNotification(userId, type, title, message, campaignId = null, campaignCode = null) {
  const notifications = await getCollection('notifications');
  
  const notification = {
    id: uuidv4(),
    user_id: userId,
    type,
    title,
    message,
    campaign_id: campaignId,
    campaign_code: campaignCode,
    is_read: false,
    created_at: new Date()
  };
  
  await notifications.insertOne(notification);
  return notification;
}

export async function createNotificationsForRoles(roles, type, title, message, campaignId = null, campaignCode = null) {
  const users = await getCollection('users');
  const targetUsers = await users.find({ role: { $in: roles } }).toArray();
  
  const notifications = [];
  for (const user of targetUsers) {
    const notification = await createNotification(
      user.id,
      type,
      title,
      message,
      campaignId,
      campaignCode
    );
    notifications.push(notification);
  }
  
  return notifications;
}

export async function getUserNotifications(userId, unreadOnly = false, limit = 20) {
  const notifications = await getCollection('notifications');
  
  const query = { user_id: userId };
  if (unreadOnly) {
    query.is_read = false;
  }
  
  return notifications
    .find(query)
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray();
}

export async function markNotificationAsRead(notificationId, userId) {
  const notifications = await getCollection('notifications');
  
  const result = await notifications.updateOne(
    { id: notificationId, user_id: userId },
    { $set: { is_read: true } }
  );
  
  return result.modifiedCount > 0;
}

export async function markAllNotificationsAsRead(userId) {
  const notifications = await getCollection('notifications');
  
  const result = await notifications.updateMany(
    { user_id: userId, is_read: false },
    { $set: { is_read: true } }
  );
  
  return result.modifiedCount;
}

export async function getUnreadCount(userId) {
  const notifications = await getCollection('notifications');
  return notifications.countDocuments({ user_id: userId, is_read: false });
}
