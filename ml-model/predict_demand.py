"""
ResilientAI - Demand Prediction ML Module
Uses RandomForest Regression for demand forecasting
"""

import sys
import json
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score
import warnings
warnings.filterwarnings('ignore')


def load_data(filepath):
    try:
        df = pd.read_csv(filepath)
        return df
    except Exception:
        return generate_synthetic_data()


def generate_synthetic_data():
    np.random.seed(42)
    dates = pd.date_range(start='2024-01-01', end='2024-12-31', freq='D')
    base_demand = 100
    trend = np.linspace(0, 30, len(dates))
    seasonal = 20 * np.sin(2 * np.pi * np.arange(len(dates)) / 365)
    weekly = 15 * np.sin(2 * np.pi * np.arange(len(dates)) / 7)
    noise = np.random.normal(0, 10, len(dates))
    demand = base_demand + trend + seasonal + weekly + noise
    demand = np.maximum(demand, 0).astype(int)
    df = pd.DataFrame({
        'date': dates,
        'orders': demand,
        'product': np.random.choice(['Electronics', 'Clothing', 'Food', 'Medicine'], len(dates)),
        'region': np.random.choice(['North', 'South', 'East', 'West'], len(dates)),
        'warehouse': np.random.choice(['WH-A', 'WH-B', 'WH-C'], len(dates))
    })
    return df


def engineer_features(df):
    df = df.copy()
    df['date'] = pd.to_datetime(df['date'])
    df = df.sort_values('date')
    df['day_of_week'] = df['date'].dt.dayofweek
    df['day_of_month'] = df['date'].dt.day
    df['month'] = df['date'].dt.month
    df['quarter'] = df['date'].dt.quarter
    df['week_of_year'] = df['date'].dt.isocalendar().week.astype(int)
    df['is_weekend'] = (df['day_of_week'] >= 5).astype(int)
    df['orders_lag7'] = df['orders'].shift(7).fillna(df['orders'].mean())
    df['orders_lag14'] = df['orders'].shift(14).fillna(df['orders'].mean())
    df['orders_rolling_7'] = df['orders'].rolling(7, min_periods=1).mean()
    df['orders_rolling_30'] = df['orders'].rolling(30, min_periods=1).mean()
    return df


def train_model(df):
    df = engineer_features(df)
    features = ['day_of_week', 'day_of_month', 'month', 'quarter',
                 'week_of_year', 'is_weekend', 'orders_lag7',
                 'orders_lag14', 'orders_rolling_7', 'orders_rolling_30']
    X = df[features]
    y = df['orders']
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    model = RandomForestRegressor(n_estimators=100, random_state=42, n_jobs=-1)
    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)
    mae = mean_absolute_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    return model, df, features, mae, r2


def predict_future(model, df, features, days=30):
    last_date = df['date'].max()
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=days, freq='D')
    predictions = []
    current_df = df.copy()

    for future_date in future_dates:
        row = {
            'date': future_date,
            'day_of_week': future_date.dayofweek,
            'day_of_month': future_date.day,
            'month': future_date.month,
            'quarter': (future_date.month - 1) // 3 + 1,
            'week_of_year': future_date.isocalendar()[1],
            'is_weekend': int(future_date.dayofweek >= 5),
            'orders_lag7': current_df['orders'].iloc[-7].mean() if len(current_df) >= 7 else current_df['orders'].mean(),
            'orders_lag14': current_df['orders'].iloc[-14].mean() if len(current_df) >= 14 else current_df['orders'].mean(),
            'orders_rolling_7': current_df['orders'].iloc[-7:].mean() if len(current_df) >= 7 else current_df['orders'].mean(),
            'orders_rolling_30': current_df['orders'].iloc[-30:].mean() if len(current_df) >= 30 else current_df['orders'].mean(),
        }
        X_future = pd.DataFrame([row])[features]
        pred = model.predict(X_future)[0]
        pred = max(0, round(pred))
        row['orders'] = pred
        predictions.append({
            'date': future_date.strftime('%Y-%m-%d'),
            'predicted_orders': pred,
            'day': future_date.strftime('%a'),
            'is_weekend': row['is_weekend'] == 1
        })
        new_row = pd.DataFrame([{'date': future_date, 'orders': pred}])
        current_df = pd.concat([current_df, new_row], ignore_index=True)
    return predictions


def calculate_weekly_trends(df, predictions):
    hist_weekly = df.groupby(pd.Grouper(key='date', freq='W'))['orders'].sum().reset_index()
    pred_df = pd.DataFrame(predictions)
    pred_df['date'] = pd.to_datetime(pred_df['date'])
    pred_weekly = pred_df.groupby(pd.Grouper(key='date', freq='W'))['predicted_orders'].sum().reset_index()
    pred_weekly.columns = ['date', 'orders']
    return {
        'historical': [{'week': str(row['date'].date()), 'orders': int(row['orders'])} for _, row in hist_weekly.tail(12).iterrows()],
        'predicted': [{'week': str(row['date'].date()), 'orders': int(row['orders'])} for _, row in pred_weekly.iterrows()]
    }


def detect_demand_spikes(predictions, threshold=1.3):
    if not predictions:
        return []
    avg_demand = np.mean([p['predicted_orders'] for p in predictions])
    spikes = []
    for p in predictions:
        if p['predicted_orders'] > avg_demand * threshold:
            spikes.append({'date': p['date'], 'predicted_orders': p['predicted_orders'], 'spike_factor': round(p['predicted_orders'] / avg_demand, 2)})
    return spikes


def main():
    filepath = sys.argv[1] if len(sys.argv) > 1 else 'data/sample_orders.csv'
    try:
        df = load_data(filepath)
        df['date'] = pd.to_datetime(df['date'])
        df = df.groupby('date')['orders'].sum().reset_index()
        model, processed_df, features, mae, r2 = train_model(df)
        daily_predictions = predict_future(model, processed_df, features, days=30)
        weekly_trends = calculate_weekly_trends(processed_df, daily_predictions)
        spikes = detect_demand_spikes(daily_predictions)
        historical_30 = [{'date': row['date'].strftime('%Y-%m-%d'), 'orders': int(row['orders'])} for _, row in processed_df.tail(30).iterrows()]
        product_breakdown = {
            'Electronics': int(processed_df['orders'].mean() * 0.3),
            'Clothing': int(processed_df['orders'].mean() * 0.25),
            'Food': int(processed_df['orders'].mean() * 0.28),
            'Medicine': int(processed_df['orders'].mean() * 0.17)
        }
        result = {
            'success': True,
            'model_performance': {'mae': round(mae, 2), 'r2_score': round(r2, 4), 'accuracy_pct': round(max(0, r2) * 100, 1)},
            'daily_predictions': daily_predictions,
            'weekly_trends': weekly_trends,
            'historical_30': historical_30,
            'demand_spikes': spikes,
            'product_breakdown': product_breakdown,
            'summary': {
                'avg_predicted_daily': round(np.mean([p['predicted_orders'] for p in daily_predictions]), 1),
                'max_predicted_daily': max([p['predicted_orders'] for p in daily_predictions]),
                'min_predicted_daily': min([p['predicted_orders'] for p in daily_predictions]),
                'total_predicted_30d': sum([p['predicted_orders'] for p in daily_predictions]),
                'spike_days': len(spikes)
            }
        }
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({'success': False, 'error': str(e), 'daily_predictions': [], 'weekly_trends': {'historical': [], 'predicted': []}, 'historical_30': [], 'demand_spikes': [], 'summary': {}}))


if __name__ == '__main__':
    main()
