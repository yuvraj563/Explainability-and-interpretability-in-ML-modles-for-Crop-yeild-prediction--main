import shap
import lime
import lime.lime_tabular
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from .config import ARTIFACTS_DIR
from .utils import get_logger

logger = get_logger(__name__)

class Explainer:
    def __init__(self, model, X_train, feature_names, model_type='tree'):
        self.model = model
        self.X_train = X_train
        self.feature_names = feature_names
        self.model_type = model_type
        self.explainer = None
        
        if model_type == 'tree':
            # optimize for tree models
            self.explainer = shap.TreeExplainer(model)
        else:
            # generic kernel explainer
            self.explainer = shap.KernelExplainer(model.predict, X_train[:100]) # Sample for speed

    def explain_local(self, X_instance):
        """
        Returns SHAP values for a single instance.
        """
        shap_values = self.explainer.shap_values(X_instance)
        
        # XGBoost/TreeExplainer returns matrix, we want vector for single instance
        if isinstance(shap_values, list): # For some models
            shap_values = shap_values[0]
            
        if len(shap_values.shape) > 1:
            shap_values = shap_values[0]
            
        return shap_values

    def generate_farmer_report(self, shap_values, instance_values, lang='en'):
        """
        Translates SHAP values into simple text.
        """
        # Zip features with importance
        feature_importance = list(zip(self.feature_names, shap_values, instance_values))
        # Sort by absolute impact
        feature_importance.sort(key=lambda x: abs(x[1]), reverse=True)
        
        top_factors = feature_importance[:3]
        
        report = []
        if lang == 'en':
            report.append("### Farm Health Report")
            for feat, imp, val in top_factors:
                effect = "increased" if imp > 0 else "decreased"
                report.append(f"- **{feat}** ({val:.2f}) has {effect} your yield.")
        else:
            # Simple Hindi mock translation
            report.append("### खेत स्वास्थ्य रिपोर्ट")
            for feat, imp, val in top_factors:
                effect = "बढ़ाया" if imp > 0 else "घटाया"
                report.append(f"- **{feat}** ({val:.2f}) ने आपकी उपज को {effect} है।")
                
        return "\n".join(report)

    def plot_summary(self, X):
        plt.figure()
        shap_values = self.explainer.shap_values(X)
        shap.summary_plot(shap_values, X, feature_names=self.feature_names, show=False)
        plt.savefig(ARTIFACTS_DIR / "shap_summary.png")
        plt.close()

def get_counterfactuals(model, instance, feature_names):
    """
    Simple What-If analysis: Vary controllable inputs (Fertilizer, Water)
    """
    recommendations = []
    # Index of controllable features
    controllable = ['Fertilizer', 'Pesticide', 'Annual_Rainfall'] # Rainfall not controllable but interesting
    
    current_pred = model.predict(instance)[0]
    
    # Try increasing fertilizer
    idx = -1
    for i, f in enumerate(feature_names):
        if 'Fertilizer' in f: # approximate match due to OneHot
             idx = i
             break
    
    if idx != -1:
        new_instance = instance.copy()
        new_instance[0, idx] *= 1.1 # +10%
        new_pred = model.predict(new_instance)[0]
        change = new_pred - current_pred
        if change > 0:
            recommendations.append(f"Increasing Fertilizer by 10% could increase yield by {change:.2f}")
            
    return recommendations
