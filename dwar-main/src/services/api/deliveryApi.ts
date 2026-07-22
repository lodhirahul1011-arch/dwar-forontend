import {authApi} from './authApi';
import type {ApiResponse, DeliverySchedule, SmsMessage} from './smsDeliveryService';

export const deliveryApi = authApi.injectEndpoints({
  endpoints: builder => ({
    receiveDeliverySms: builder.mutation<
      ApiResponse<{
        smsId: string | null;
        company: string;
        status: string;
        scheduleUpdated: boolean;
        scheduleId?: string | null;
        confidence: number;
        duplicate?: boolean;
        ignored?: boolean;
      }>,
      {smsText: string; senderPhone?: string; messageId?: string}
    >({
      query: body => ({
        url: '/api/v1/sms/receive',
        method: 'POST',
        body,
      }),
    }),

    getUpcomingSchedules: builder.query<
      ApiResponse<DeliverySchedule[]>,
      {skip?: number; limit?: number} | void
    >({
      query: params => ({
        url: '/api/v1/sms/deliveries/upcoming',
        method: 'GET',
        params: {
          skip: params?.skip ?? 0,
          limit: params?.limit ?? 50,
        },
      }),
    }),

    getDeliveryScheduleHistory: builder.query<
      ApiResponse<DeliverySchedule[]>,
      {skip?: number; limit?: number} | void
    >({
      query: params => ({
        url: '/api/v1/sms/deliveries/history',
        method: 'GET',
        params: {
          skip: params?.skip ?? 0,
          limit: params?.limit ?? 50,
        },
      }),
    }),

    getDeliveryScheduleDetails: builder.query<
      ApiResponse<DeliverySchedule>,
      {scheduleId: string}
    >({
      query: ({scheduleId}) => ({
        url: `/api/v1/sms/deliveries/${scheduleId}`,
        method: 'GET',
      }),
    }),

    getDeliveryScheduleMessages: builder.query<
      ApiResponse<SmsMessage[]>,
      {scheduleId: string; skip?: number; limit?: number}
    >({
      query: ({scheduleId, skip = 0, limit = 50}) => ({
        url: `/api/v1/sms/deliveries/${scheduleId}/messages`,
        method: 'GET',
        params: {skip, limit},
      }),
    }),

    searchDeliverySchedules: builder.query<
      ApiResponse<DeliverySchedule[]>,
      {referenceId?: string; company?: string; skip?: number; limit?: number}
    >({
      query: ({referenceId, company, skip = 0, limit = 50}) => ({
        url: '/api/v1/sms/deliveries/search',
        method: 'GET',
        params: {referenceId, company, skip, limit},
      }),
    }),

    getDeliveryStats: builder.query<
      ApiResponse<{
        totalSms: number;
        statistics: {
          upcoming: number;
          delivered: number;
          failed: number;
        };
        byCompany: Record<string, number>;
      }>,
      void
    >({
      query: () => ({
        url: '/api/v1/sms/stats',
        method: 'GET',
      }),
    }),

    markDeliveryScheduleDelivered: builder.mutation<
      ApiResponse<DeliverySchedule>,
      {scheduleId: string}
    >({
      query: ({scheduleId}) => ({
        url: `/api/v1/sms/deliveries/${scheduleId}/mark-delivered`,
        method: 'PATCH',
      }),
    }),

    markDeliveryScheduleFailed: builder.mutation<
      ApiResponse<DeliverySchedule>,
      {scheduleId: string; reason?: string}
    >({
      query: ({scheduleId, reason}) => ({
        url: `/api/v1/sms/deliveries/${scheduleId}/mark-failed`,
        method: 'PATCH',
        body: reason ? {reason} : undefined,
      }),
    }),

    respondDeliveryRequest: builder.mutation<
      ApiResponse<{
        schedule: DeliverySchedule;
        tablet?: { sessionId?: string | null; state?: string | null; otpPreview?: string | null };
      }>,
      {scheduleId: string; decision: 'approved' | 'rejected'; reason?: string}
    >({
      query: ({scheduleId, decision, reason}) => ({
        url: `/api/v1/sms/deliveries/${scheduleId}/respond`,
        method: 'PATCH',
        body: { decision, ...(reason ? { reason } : {}) },
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useLazyGetUpcomingSchedulesQuery,
  useLazyGetDeliveryScheduleHistoryQuery,
  useLazyGetDeliveryScheduleDetailsQuery,
  useLazyGetDeliveryScheduleMessagesQuery,
  useLazySearchDeliverySchedulesQuery,
  useLazyGetDeliveryStatsQuery,
  useReceiveDeliverySmsMutation,
  useMarkDeliveryScheduleDeliveredMutation,
  useMarkDeliveryScheduleFailedMutation,
  useRespondDeliveryRequestMutation,
} = deliveryApi;
