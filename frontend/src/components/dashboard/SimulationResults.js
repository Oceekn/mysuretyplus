import React, { useState, useEffect, useMemo } from 'react';
import { Card, Row, Col, Statistic, Button, Space, Tag, Alert, Divider, Typography } from 'antd';
import { 
  ReloadOutlined, 
  BarChartOutlined, 
  LineChartOutlined,
  DownloadOutlined,
  InfoCircleOutlined
} from '@ant-design/icons';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area, BarChart, Bar
} from 'recharts';
import styled from 'styled-components';

const { Title, Text, Paragraph } = Typography;

const ResultsContainer = styled.div`
  .ant-card {
    margin-bottom: 16px;
  }
  
  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: scale(0.95);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  
  @keyframes pulse {
    0%, 100% {
      opacity: 1;
    }
    50% {
      opacity: 0.5;
    }
  }
  
  @keyframes drawLine {
    from {
      stroke-dasharray: 1000;
      stroke-dashoffset: 1000;
    }
    to {
      stroke-dasharray: 1000;
      stroke-dashoffset: 0;
    }
  }
  
  @keyframes glow {
    0%, 100% {
      filter: drop-shadow(0 0 5px rgba(24, 144, 255, 0.3));
    }
    50% {
      filter: drop-shadow(0 0 15px rgba(24, 144, 255, 0.6));
    }
  }
  
  @keyframes slideInUp {
    from {
      opacity: 0;
      transform: translateY(30px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  
  @keyframes bounce {
    0%, 20%, 50%, 80%, 100% {
      transform: translateY(0);
    }
    40% {
      transform: translateY(-10px);
    }
    60% {
      transform: translateY(-5px);
    }
  }
`;

const ChartContainer = styled.div`
  height: 400px;
  margin: 16px 0;
  animation: slideInUp 0.8s ease-out;
  
  &:hover {
    transform: translateY(-2px);
    transition: transform 0.3s ease;
  }
  
  .recharts-wrapper {
    animation: fadeIn 1s ease-in;
  }
  
  .recharts-line {
    animation: drawLine 2s ease-in-out;
  }
  
  .recharts-dot {
    animation: bounce 0.6s ease-in-out;
  }
`;

const MetricCard = styled(Card)`
  text-align: center;
  
  .ant-statistic-title {
    font-size: 14px;
    color: #666;
  }
  
  .ant-statistic-content {
    font-size: 24px;
    font-weight: bold;
  }
`;

const SimulationResults = ({ results, onReload }) => {
  // Supprimer les états qui causent des re-renders

  // Supprimer le useEffect qui cause le rechargement
  // Les données sont préparées directement dans le rendu

  const prepareChartData = () => {
    if (!results?.real_cumulative || !results?.simulated_provisions) return [];

    // Étendre les données pour correspondre à l'axe X : 0, 500, 1000, 1500, 2000
    const dataLength = results.real_cumulative.length;
    const specificPeriods = results?.x_axis_values || Array.from({length: dataLength}, (_, i) => Math.round((i / (dataLength - 1)) * 2000));

    // Données réelles avec la numérotation spécifique
    const realData = results.real_cumulative.map((value, index) => {
      const period = specificPeriods[index] || index + 1;
      return {
        period: period,
        value: value,
        type: 'Réel'
      };
    });

    // Utiliser les vraies trajectoires simulées du backend si disponibles
    if (results.simulated_cumulative && results.simulated_cumulative.length > 0) {
      let simulatedData = [];
      const maxSamples = Math.min(20, results.simulated_cumulative.length);
      
      for (let i = 0; i < maxSamples; i++) {
        const trajectory = results.simulated_cumulative[i];
        const sampleData = trajectory.map((value, index) => {
          const period = specificPeriods[index] || index + 1;
          return {
            period: period,
            value: value,
            type: `Simulation ${i + 1}`
          };
        });
        simulatedData.push(...sampleData);
      }
      
      return [...realData, ...simulatedData];
    }

    // Fallback: générer des données simulées basées sur les provisions (version stable)
    let simulatedData = [];
    const maxSamples = Math.min(20, results.simulated_provisions.length);
    
    for (let i = 0; i < maxSamples; i++) {
      const provision = results.simulated_provisions[i];
      const sampleData = [];
      const steps = Math.min(results.real_cumulative.length, specificPeriods.length);
      
      // Utiliser un seed basé sur l'index pour des valeurs stables
      const seed = i * 1000;
      
      for (let j = 0; j < steps; j++) {
        const period = specificPeriods[j] || j + 1;
        const realValue = results.real_cumulative[j] || 0;
        
        // Variation stable basée sur l'index et la provision
        const provisionRatio = provision / results.real_provision;
        const stableFactor = 0.5 + (Math.sin(seed + j) * 0.3); // Valeur stable entre 0.2 et 0.8
        const stableVariation = Math.sin(seed + j * 0.1) * (results.real_provision * 0.1);
        
        const simulatedValue = (realValue * provisionRatio * stableFactor) + stableVariation;
        
        sampleData.push({
          period: period,
          value: simulatedValue,
          type: `Simulation ${i + 1}`
        });
      }
      simulatedData.push(...sampleData);
    }

    return [...realData, ...simulatedData];
  };

  const prepareDensityData = () => {
    // Ne plus générer de courbe de densité côté frontend
    // La courbe est maintenant générée par le backend et affichée comme image
    return [];
  };

  const getRiskZone = (provision) => {
    if (!results.percentiles) return 'low';
    
    const { p95, p97_5, p99 } = results.percentiles;
    
    if (provision >= p99) return 'critical';
    if (provision >= p97_5) return 'high';
    if (provision >= p95) return 'medium';
    return 'low';
  };

  const getRiskZoneColor = (zone) => {
    const colors = {
      low: '#52c41a',
      medium: '#faad14',
      high: '#fa8c16',
      critical: '#f5222d'
    };
    return colors[zone] || '#d9d9d9';
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XAF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatPercentage = (value) => {
    return `${(value * 100).toFixed(1)}%`;
  };

  // Mémoriser les données pour éviter les re-renders causés par Math.random()
  const currentChartData = useMemo(() => {
    if (!results?.real_cumulative || !results?.simulated_provisions) return [];
    return prepareChartData();
  }, [results?.real_cumulative, results?.simulated_provisions, results?.real_provision, results?.x_axis_values]);
  
  const currentDensityData = useMemo(() => {
    return prepareDensityData();
  }, []);

  if (!results) {
    return (
      <Alert
        message="Aucun résultat disponible"
        description="Lancez une simulation pour voir les résultats"
        type="info"
        showIcon
      />
      );
  }

  return (
    <ResultsContainer>
      <Card 
        title={
          <Space>
            <BarChartOutlined />
            Résultats de la Simulation
            <Tag color="blue">{results.method.toUpperCase()}</Tag>
            <Tag color="green">{results.num_samples} échantillons</Tag>
          </Space>
        }
        extra={
          <Space>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={onReload}
              type="primary"
            >
              Relancer
            </Button>
            <Button icon={<DownloadOutlined />}>
              Exporter
            </Button>
          </Space>
        }
      >
        {/* Métriques principales */}
        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
          <Col span={6}>
            <MetricCard size="small">
              <Statistic
                title="Provision Réelle"
                value={formatCurrency(results.real_provision)}
                valueStyle={{ color: '#1890ff' }}
              />
            </MetricCard>
          </Col>
          <Col span={6}>
            <MetricCard size="small">
              <Statistic
                title="Moyenne Simulée"
                value={formatCurrency(
                  results.simulated_provisions.reduce((a, b) => a + b, 0) / 
                  results.simulated_provisions.length
                )}
                valueStyle={{ color: '#52c41a' }}
              />
            </MetricCard>
          </Col>
          <Col span={6}>
            <MetricCard size="small">
              <Statistic
                title="Niveau de Confiance"
                value={formatPercentage(results.alpha)}
                valueStyle={{ color: '#722ed1' }}
              />
            </MetricCard>
          </Col>
          <Col span={6}>
            <MetricCard size="small">
              <Statistic
                title="Échantillons"
                value={results.num_samples}
                valueStyle={{ color: '#fa8c16' }}
              />
            </MetricCard>
          </Col>
        </Row>

        {/* Graphique de trajectoire des transactions - Image Base64 intégrée */}
        <Card title="📈 Trajectoire des Transactions (Montants Cumulés)" size="small">
          <div style={{
            height: '500px',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#fafafa',
            borderRadius: '8px',
            position: 'relative',
            overflow: 'hidden'
          }}>
            {results.trajectory_plot?.image_base64 ? (
              <img
                src={results.trajectory_plot.image_base64}
                alt={`Trajectoire des transactions ${results.method}`}
                style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  animation: 'fadeIn 0.5s ease-in',
                  borderRadius: '4px',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                }}
                onError={(e) => {
                  console.error('Erreur de chargement de l\'image:', e);
                  e.target.style.display = 'none';
                }}
              />
            ) : (
              <div style={{
                textAlign: 'center',
                color: '#666',
                animation: 'pulse 1.5s ease-in-out infinite'
              }}>
                <div style={{ fontSize: '24px', marginBottom: '16px' }}>📈</div>
                <div>Génération du graphique des trajectoires...</div>
                <div style={{ fontSize: '12px', marginTop: '8px' }}>
                  Cette opération peut prendre quelques secondes selon le nombre d'échantillons
                </div>
                <div style={{ fontSize: '10px', marginTop: '4px', color: '#999' }}>
                  Le backend génère l'image avec matplotlib et la convertit en base64
                </div>
              </div>
            )}
          </div>
        </Card>

            {/* Graphique de densité des provisions - Image Base64 intégrée */}
            <Card title={`📊 Courbe de Densité des Provisions (Méthode ${results.method})`} size="small">
              <div style={{
                height: '500px',
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#fafafa',
                borderRadius: '8px',
                position: 'relative',
                overflow: 'hidden'
              }}>
                {results.density_curve?.image_base64 ? (
                  <img
                    src={results.density_curve.image_base64}
                    alt={`Courbe de densité ${results.method}`}
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                      animation: 'fadeIn 0.5s ease-in',
                      borderRadius: '4px',
                      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                    }}
                    onError={(e) => {
                      console.error('Erreur de chargement de l\'image:', e);
                      e.target.style.display = 'none';
                    }}
                  />
                ) : (
                  <div style={{
                    textAlign: 'center',
                    color: '#666',
                    animation: 'pulse 1.5s ease-in-out infinite'
                  }}>
                    <div style={{ fontSize: '24px', marginBottom: '16px' }}>📊</div>
                    <div>Génération de la courbe de densité...</div>
                    <div style={{ fontSize: '12px', marginTop: '8px' }}>
                      Cette opération peut prendre quelques secondes selon le nombre d'échantillons
                    </div>
                    <div style={{ fontSize: '10px', marginTop: '4px', color: '#999' }}>
                      Le backend génère l'image avec matplotlib et la convertit en base64
                    </div>
                  </div>
                )}
              </div>
          
          {/* Indicateurs de risque avec montants */}
                      <Row gutter={16} style={{ marginTop: 16 }}>
                        <Col span={8}>
                          <Card size="small" style={{ backgroundColor: '#90EE90', opacity: 0.8, border: '2px solid #90EE90' }}>
                            <Statistic 
                              title="Provision 5%" 
                              value={results.percentiles?.['95%'] || 0} 
                              formatter={(value) => formatCurrency(value)}
                              valueStyle={{ color: '#000', fontWeight: 'bold', fontSize: '16px' }}
                            />
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card size="small" style={{ backgroundColor: '#3CB371', opacity: 0.8, border: '2px solid #3CB371' }}>
                            <Statistic 
                              title="Provision 2.5%" 
                              value={results.percentiles?.['97.5%'] || 0} 
                              formatter={(value) => formatCurrency(value)}
                              valueStyle={{ color: '#000', fontWeight: 'bold', fontSize: '16px' }}
                            />
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card size="small" style={{ backgroundColor: '#006400', opacity: 0.8, border: '2px solid #006400' }}>
                            <Statistic 
                              title="Provision 1%" 
                              value={results.percentiles?.['99%'] || 0} 
                              formatter={(value) => formatCurrency(value)}
                              valueStyle={{ color: '#fff', fontWeight: 'bold', fontSize: '16px' }}
                            />
                          </Card>
                        </Col>
                      </Row>
        </Card>

        {/* Nouveau graphique pour les simulations uniquement */}
        <Card title="🎯 Graphique des Simulations" size="small">
          <ChartContainer style={{ height: '500px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={currentChartData.filter(d => d.type !== 'Réel')} margin={{ top: 30, right: 50, left: 50, bottom: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="period" 
                  angle={-45}
                  textAnchor="end"
                  height={100}
                  interval="preserveStartEnd"
                  tick={{ fontSize: 12 }}
                  domain={['dataMin', 'dataMax']}
                />
                <YAxis 
                  tickFormatter={(value) => formatCurrency(value)}
                  width={140}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip 
                  formatter={(value) => formatCurrency(value)}
                  labelFormatter={(label) => `Période ${label}`}
                />
                <Legend />
                {/* Lignes des simulations uniquement */}
                {Array.from(new Set(currentChartData.filter(d => d.type !== 'Réel').map(d => d.type))).map((type, index) => {
                  // Couleurs différentes pour chaque simulation
                  const colors = ['#722ed1', '#9254de', '#b37feb', '#d3adf7', '#efdbff', '#f9f0ff', '#722ed1', '#9254de', '#b37feb', '#d3adf7'];
                  const color = colors[index % colors.length];
                  
                  return (
                    <Line
                      key={type}
                      type="linear"
                      dataKey="value"
                      stroke={color}
                      strokeWidth={2}
                      dot={false}
                      data={currentChartData.filter(d => d.type === type)}
                      name={type}
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
          <Text type="secondary">
            Graphique montrant uniquement les trajectoires des simulations
          </Text>
        </Card>

        {/* Statistiques détaillées */}
        <Card title="📋 Statistiques Détaillées" size="small">
          <Row gutter={[16, 16]}>
            <Col span={12}>
              <Title level={5}>Percentiles</Title>
              <Row gutter={[8, 8]}>
                <Col span={8}>
                  <Text>P5: {formatCurrency(results.percentiles?.['5%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P25: {formatCurrency(results.percentiles?.['25%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P50: {formatCurrency(results.percentiles?.['50%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P75: {formatCurrency(results.percentiles?.['75%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P95: {formatCurrency(results.percentiles?.['95%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P99: {formatCurrency(results.percentiles?.['99%'] || 0)}</Text>
                </Col>
              </Row>
            </Col>
            <Col span={12}>
              <Title level={5}>Intervalle de Confiance</Title>
              <Row gutter={[8, 8]}>
                <Col span={12}>
                  <Text>Niveau: {formatPercentage(results.alpha)}</Text>
                </Col>
                <Col span={12}>
                  <Text>Borne inférieure: {formatCurrency(results.confidence_interval?.lower || 0)}</Text>
                </Col>
                <Col span={12}>
                  <Text>Borne supérieure: {formatCurrency(results.confidence_interval?.upper || 0)}</Text>
                </Col>
              </Row>
            </Col>
          </Row>
        </Card>
      </Card>

      {/* Informations sur la simulation */}
      <Card title="ℹ️ Informations sur la Simulation" size="small">
        <Row gutter={[16, 16]}>
          <Col span={8}>
            <Text strong>Méthode:</Text> {results.method}
          </Col>
          <Col span={8}>
            <Text strong>Statut:</Text> 
            <Tag color={results.status === 'completed' ? 'green' : 'orange'}>
              {results.status}
            </Tag>
          </Col>
          <Col span={8}>
            <Text strong>Créée le:</Text> {new Date(results.created_at).toLocaleString()}
          </Col>
          {results.completed_at && (
            <Col span={8}>
              <Text strong>Terminée le:</Text> {new Date(results.completed_at).toLocaleString()}
            </Col>
          )}
          <Col span={8}>
            <Text strong>Durée:</Text> {
              results.completed_at && results.created_at 
                ? `${Math.round((new Date(results.completed_at) - new Date(results.created_at)) / 1000)}s`
                : 'En cours...'
            }
          </Col>
        </Row>
      </Card>
    </ResultsContainer>
  );
};

export default SimulationResults;
